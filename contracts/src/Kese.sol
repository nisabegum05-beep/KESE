// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ILendingPool} from "./interfaces/ILendingPool.sol";

/// @title KESE — a single-term mutual debt-support pool (testnet experiment)
/// @notice Inspired by the Ahi solidarity chest. Anyone may call `kurtar()` (rescue). The contract itself
///         decides who is helped, in which order, and whether the shared risk budget allows it. Collateral is
///         never touched; the pool repays debt directly and becomes the member's creditor.
///         This is not insurance and does not guarantee a rescue.
/// @dev Public/external names are kept in Turkish to match the specification (KESE.md) and the deployed ABI:
///      katil = join, kurtar = rescue, tara = preview, ode = repay, vadeDoldur = mark defaulted,
///      hesaplas = settle, payCek = claim share. See packages/shared for the English adapter.
contract Kese is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ---------------------------------------------------------------- Parameters (fixed by spec)
    uint256 public constant KATKI = 100e6; // contribution per member, once (6 decimals)
    uint256 public constant AZAMI_BORC = 2_000e6; // max debt at join and at rescue
    uint256 public constant TOPLAM_HAK = 500e6; // max cumulative principal per member per term
    uint256 public constant AZAMI_UYE = 200; // max members
    uint256 public constant HF_ALT = 1e18; // rescue window lower bound, inclusive
    uint256 public constant HF_UST = 1.05e18; // rescue window upper bound, exclusive
    uint256 public constant HF_HEDEF = 1.1e18; // target health factor after rescue
    uint256 public constant HEDEF_BPS = 11_000; // target health factor in basis points
    uint256 public constant VADE = 604_800; // 7-day repayment term, inclusive
    uint256 public constant AZAMI_BASARI = 3; // max successful rescues per call

    /// @notice Decision codes. YOK = eligible / rescued; everything else is a deferral reason.
    enum Sebep {
        YOK, // eligible
        ACIK_KAYIT, // open rescue record not yet repaid
        BORC_LIMIT, // debt above AZAMI_BORC
        HAK_YETERSIZ, // remaining allowance below required amount (no partial rescue)
        TEKRAR_ESIK, // repeat rescue needs treasury * 2 >= K0
        YETERSIZ_KASA, // treasury cannot cover amount + keeper tip
        ORTAK_RISK, // shared risk budget would be exceeded
        HAVUZ_HATA, // lending pool call failed or post-checks failed; member rolled back
        TUR_DOLU // per-call success cap reached
    }

    struct Uye {
        uint32 no; // member number, starts at 1
        bool aktif; // false after default
        uint16 yardimSayisi; // rescues received (including imported history)
        bool cekti; // settlement share claimed
        uint256 kullanilan; // cumulative principal received
    }

    struct Kayit {
        uint128 r; // principal repaid into the pool
        uint128 bahsis; // keeper tip paid out
        uint128 e; // exposure above the member's contribution
        uint64 vade; // repayment deadline (inclusive)
        bool acik; // open record
    }

    struct Karar {
        address uye;
        uint8 sebep;
        uint256 hf;
        uint256 r;
        uint256 bahsis;
    }

    IERC20 public immutable token;
    ILendingPool public immutable havuz;
    address public immutable kurucu; // setup admin; no powers after setup closes
    uint256 public immutable donemBitis; // absolute term end, fixed at deployment

    bool public kurulumAcik = true;
    uint256 public K0; // starting capital, fixed when setup closes
    uint256 public riskButcesi; // K0 / 10
    uint256 public kasa; // accounting treasury; direct transfers are never counted
    uint256 public acikRisk; // exposure of open records
    uint256 public kesinRisk; // exposure realised by defaults
    uint256 public toplamKayip; // total realised loss (principal + tip)
    uint256 public acikSayisi; // open records
    uint256 public aktifSayisi; // active (non-defaulted) members
    uint256 public tur; // rescue call counter

    bool public hesaplasildi;
    uint256 public hakSahibi; // eligible claimants frozen at settlement
    uint256 public pay; // equal share frozen at settlement
    uint256 public artik; // rounding remainder, reported separately

    address[] public uyeListesi;
    mapping(address => Uye) public uyeler;
    mapping(address => Kayit) public kayitlar;
    mapping(address => uint256) public kayitNo; // id of the member's latest record
    uint256 public kayitSayaci;

    event Katildi(address indexed uye, uint256 no);
    event GecmisTanimlandi(address indexed uye, uint256 kullanilan, uint256 yardimSayisi);
    event KurulumKapandi(uint256 K0, uint256 riskButcesi, uint256 uyeSayisi);
    event TurBasladi(uint256 indexed tur, address indexed cagiran, uint256 kasa);
    /// @notice A member was rescued: debt reduced by `r`, collateral unchanged, tip paid to `cagiran`.
    event Yardim(
        uint256 indexed tur,
        address indexed uye,
        uint256 kayitNo,
        uint256 r,
        uint256 bahsis,
        uint256 hfOnce,
        uint256 hfSonra,
        uint256 teminat,
        address cagiran
    );
    /// @notice A candidate was deferred. `kasa` is the treasury at decision time.
    event Atlandi(uint256 indexed tur, address indexed uye, uint8 sebep, uint256 hf, uint256 r, uint256 kasa);
    event TurBitti(uint256 indexed tur, uint256 basari, uint256 kasa);
    event BakiyeAcigi(uint256 bakiye, uint256 kasa);
    event Odendi(address indexed uye, address indexed odeyen, uint256 tutar, uint256 kasa);
    event Temerrut(address indexed uye, uint256 kayip, uint256 kesinRisk);
    event Hesaplasma(uint256 kasa, uint256 hakSahibi, uint256 pay, uint256 artik);
    event Cekildi(address indexed uye, uint256 pay);

    error YalnizKurucu();
    error KurulumKapali();
    error KurulumAcikHata();
    error ZatenUye();
    error UyeDegil();
    error UyeSiniri();
    error BorcLimitiAsildi();
    error HakSiniri();
    error DonemBitti();
    error DonemSurmekte();
    error KayitYok();
    error VadeGecti();
    error VadeDolmadi();
    error AcikKayitVar();
    error ZatenHesaplasildi();
    error HesaplasmaYok();
    error CekimYok();
    error YalnizKese();
    error RepayTutmadi();
    error TeminatDegisti();
    error HedefeUlasilmadi();
    error HataliDonem();

    modifier onlyAdmin() {
        if (msg.sender != kurucu) revert YalnizKurucu();
        _;
    }

    constructor(IERC20 token_, ILendingPool pool_, uint256 termEnd_) {
        if (termEnd_ <= block.timestamp) revert HataliDonem();
        token = token_;
        havuz = pool_;
        kurucu = msg.sender;
        donemBitis = termEnd_;
    }

    // ---------------------------------------------------------------- Setup

    /// @notice Join once with a 100 tUSD contribution. Debt must be at most 2,000 at join time.
    function katil() external nonReentrant {
        if (!kurulumAcik) revert KurulumKapali();
        if (uyeler[msg.sender].no != 0) revert ZatenUye();
        if (uyeListesi.length >= AZAMI_UYE) revert UyeSiniri();
        if (havuz.borc(msg.sender) > AZAMI_BORC) revert BorcLimitiAsildi();
        token.safeTransferFrom(msg.sender, address(this), KATKI);
        kasa += KATKI;
        uyeListesi.push(msg.sender);
        uyeler[msg.sender] =
            Uye({no: uint32(uyeListesi.length), aktif: true, yardimSayisi: 0, cekti: false, kullanilan: 0});
        aktifSayisi++;
        emit Katildi(msg.sender, uyeListesi.length);
    }

    /// @notice Import history carried over from a previous term. Setup only.
    function gecmisTanimla(address member, uint256 usedAllowance, uint16 rescueCount) external onlyAdmin {
        if (!kurulumAcik) revert KurulumKapali();
        if (uyeler[member].no == 0) revert UyeDegil();
        if (usedAllowance > TOPLAM_HAK) revert HakSiniri();
        uyeler[member].kullanilan = usedAllowance;
        uyeler[member].yardimSayisi = rescueCount;
        emit GecmisTanimlandi(member, usedAllowance, rescueCount);
    }

    /// @notice Irreversible. Freezes K0 and the member list; the admin has no further powers.
    function kurulumuKapat() external onlyAdmin {
        if (!kurulumAcik) revert KurulumKapali();
        kurulumAcik = false;
        K0 = kasa;
        riskButcesi = kasa / 10;
        emit KurulumKapandi(K0, riskButcesi, uyeListesi.length);
    }

    // ---------------------------------------------------------------- Decision logic (shared by tara and kurtar)

    /// @notice Principal needed to lift `hf18` to 1.10: ceil((11000 - floor(hf18 / 1e14)) * debt / 11000).
    function gerekenR(uint256 hf18, uint256 debt) public pure returns (uint256) {
        uint256 hBps = hf18 / 1e14;
        if (hBps >= HEDEF_BPS) return 0;
        return ((HEDEF_BPS - hBps) * debt + HEDEF_BPS - 1) / HEDEF_BPS;
    }

    /// @dev Active members inside the rescue window, sorted by priority:
    ///      never rescued first, then lower health factor, then lower member number. Caller-independent.
    function _rankedCandidates() internal view returns (address[] memory members, uint256[] memory hfs) {
        uint256 n = uyeListesi.length;
        address[] memory buf = new address[](n);
        uint256[] memory bufHf = new uint256[](n);
        uint256 count;
        for (uint256 i; i < n; i++) {
            address m = uyeListesi[i];
            if (!uyeler[m].aktif) continue;
            uint256 hf = havuz.saglik(m);
            if (hf < HF_ALT || hf >= HF_UST) continue;
            uint256 j = count; // insertion sort
            while (j > 0 && _hasPriority(m, hf, buf[j - 1], bufHf[j - 1])) {
                buf[j] = buf[j - 1];
                bufHf[j] = bufHf[j - 1];
                j--;
            }
            buf[j] = m;
            bufHf[j] = hf;
            count++;
        }
        members = new address[](count);
        hfs = new uint256[](count);
        for (uint256 i; i < count; i++) {
            members[i] = buf[i];
            hfs[i] = bufHf[i];
        }
    }

    function _hasPriority(address a, uint256 hfA, address b, uint256 hfB) internal view returns (bool) {
        bool firstTimeA = uyeler[a].yardimSayisi == 0;
        bool firstTimeB = uyeler[b].yardimSayisi == 0;
        if (firstTimeA != firstTimeB) return firstTimeA;
        if (hfA != hfB) return hfA < hfB;
        return uyeler[a].no < uyeler[b].no;
    }

    /// @dev Fixed check order: eligibility -> remaining allowance -> repeat threshold -> liquidity -> risk budget.
    function _evaluate(address member, uint256 hf, uint256 treasury, uint256 exposure)
        internal
        view
        returns (Sebep reason, uint256 principal, uint256 tip, uint256 risk)
    {
        uint256 debt = havuz.borc(member);
        principal = gerekenR(hf, debt);
        tip = principal / 200;
        uint256 outflow = principal + tip;
        risk = outflow > KATKI ? outflow - KATKI : 0;
        Uye storage m = uyeler[member];
        if (kayitlar[member].acik) return (Sebep.ACIK_KAYIT, principal, tip, risk);
        if (debt > AZAMI_BORC) return (Sebep.BORC_LIMIT, principal, tip, risk);
        if (m.kullanilan + principal > TOPLAM_HAK) return (Sebep.HAK_YETERSIZ, principal, tip, risk);
        if (m.yardimSayisi > 0 && treasury * 2 < K0) return (Sebep.TEKRAR_ESIK, principal, tip, risk);
        if (treasury < outflow) return (Sebep.YETERSIZ_KASA, principal, tip, risk);
        if (exposure + risk > riskButcesi) return (Sebep.ORTAK_RISK, principal, tip, risk);
        return (Sebep.YOK, principal, tip, risk);
    }

    /// @notice Preview of what `kurtar()` would do now, using the same rules and assuming pool calls succeed.
    /// @return kararlar Candidates in priority order with their decision.
    /// @return uygulanabilir Number of rescues that would succeed.
    function tara() public view returns (Karar[] memory kararlar, uint256 uygulanabilir) {
        if (kurulumAcik || block.timestamp >= donemBitis) return (new Karar[](0), 0);
        if (token.balanceOf(address(this)) < kasa) return (new Karar[](0), 0);
        (address[] memory members, uint256[] memory hfs) = _rankedCandidates();
        kararlar = new Karar[](members.length);
        uint256 treasury = kasa;
        uint256 exposure = acikRisk + kesinRisk;
        for (uint256 i; i < members.length; i++) {
            if (uygulanabilir >= AZAMI_BASARI) {
                kararlar[i] = Karar(members[i], uint8(Sebep.TUR_DOLU), hfs[i], 0, 0);
                continue;
            }
            (Sebep reason, uint256 principal, uint256 tip, uint256 risk) =
                _evaluate(members[i], hfs[i], treasury, exposure);
            kararlar[i] = Karar(members[i], uint8(reason), hfs[i], principal, tip);
            if (reason == Sebep.YOK) {
                uygulanabilir++;
                treasury -= principal + tip;
                exposure += risk;
            }
        }
    }

    // ---------------------------------------------------------------- Rescue

    /// @notice Permissionless, parameterless rescue. At most three successful rescues per call.
    function kurtar() external nonReentrant returns (uint256 basari) {
        if (kurulumAcik) revert KurulumAcikHata();
        if (block.timestamp >= donemBitis) revert DonemBitti();
        uint256 round = ++tur;
        emit TurBasladi(round, msg.sender, kasa);
        uint256 balance = token.balanceOf(address(this));
        if (balance < kasa) {
            emit BakiyeAcigi(balance, kasa);
            emit TurBitti(round, 0, kasa);
            return 0;
        }
        (address[] memory members, uint256[] memory hfs) = _rankedCandidates();
        for (uint256 i; i < members.length && basari < AZAMI_BASARI; i++) {
            address m = members[i];
            (Sebep reason, uint256 principal, uint256 tip, uint256 risk) =
                _evaluate(m, hfs[i], kasa, acikRisk + kesinRisk);
            if (reason != Sebep.YOK) {
                emit Atlandi(round, m, uint8(reason), hfs[i], principal, kasa);
                continue;
            }
            try this.yardimUygula(m, principal, tip, risk, msg.sender) returns (uint256 hfAfter, uint256 collateral)
            {
                basari++;
                emit Yardim(round, m, kayitNo[m], principal, tip, hfs[i], hfAfter, collateral, msg.sender);
            } catch {
                emit Atlandi(round, m, uint8(Sebep.HAVUZ_HATA), hfs[i], principal, kasa);
            }
        }
        emit TurBitti(round, basari, kasa);
    }

    /// @notice Executes one rescue. Callable only by this contract from `kurtar()`; a revert rolls back every
    ///         effect for this member (allowance, record, treasury, tip) and the loop continues.
    function yardimUygula(address member, uint256 principal, uint256 tip, uint256 risk, address caller)
        external
        returns (uint256 hfAfter, uint256 collateral)
    {
        if (msg.sender != address(this)) revert YalnizKese();
        uint256 collateralBefore = havuz.teminat(member);
        uint256 debtBefore = havuz.borc(member);

        kasa -= principal + tip;
        Uye storage m = uyeler[member];
        m.kullanilan += principal;
        m.yardimSayisi += 1;
        // forge-lint: disable-next-line(unsafe-typecast)
        kayitlar[member] = Kayit({
            r: uint128(principal),
            bahsis: uint128(tip),
            e: uint128(risk),
            vade: uint64(block.timestamp + VADE),
            acik: true
        });
        acikRisk += risk;
        acikSayisi++;
        kayitNo[member] = ++kayitSayaci;

        token.forceApprove(address(havuz), principal);
        havuz.repay(address(token), principal, 2, member);
        token.forceApprove(address(havuz), 0);

        if (havuz.borc(member) != debtBefore - principal) revert RepayTutmadi();
        collateral = havuz.teminat(member);
        if (collateral != collateralBefore) revert TeminatDegisti();
        hfAfter = havuz.saglik(member);
        if (hfAfter < HF_HEDEF) revert HedefeUlasilmadi();

        if (tip > 0) token.safeTransfer(caller, tip);
    }

    // ---------------------------------------------------------------- Repayment and default

    /// @notice Closes `member`'s open record with principal + 1% fee, up to and including the deadline.
    ///         The caller pays.
    function ode(address member) external nonReentrant {
        Kayit storage k = kayitlar[member];
        if (!k.acik) revert KayitYok();
        if (block.timestamp > k.vade) revert VadeGecti();
        uint256 amount = uint256(k.r) + uint256(k.r) / 100;
        token.safeTransferFrom(msg.sender, address(this), amount);
        kasa += amount;
        acikRisk -= k.e;
        k.acik = false;
        acikSayisi--;
        emit Odendi(member, msg.sender, amount, kasa);
    }

    /// @notice Anyone may close an overdue record. The loss is recorded once; the treasury is not reduced again.
    function vadeDoldur(address member) external nonReentrant {
        Kayit storage k = kayitlar[member];
        if (!k.acik) revert KayitYok();
        if (block.timestamp <= k.vade) revert VadeDolmadi();
        k.acik = false;
        acikSayisi--;
        acikRisk -= k.e;
        kesinRisk += k.e;
        uint256 loss = uint256(k.r) + uint256(k.bahsis);
        toplamKayip += loss;
        uyeler[member].aktif = false;
        aktifSayisi--;
        emit Temerrut(member, loss, kesinRisk);
    }

    // ---------------------------------------------------------------- Term end

    /// @notice One-time settlement after the term ends, setup is closed and no record is open.
    ///         Freezes an equal share per non-defaulted member; the remainder is reported separately.
    function hesaplas() external nonReentrant {
        if (kurulumAcik) revert KurulumAcikHata();
        if (block.timestamp < donemBitis) revert DonemSurmekte();
        if (acikSayisi != 0) revert AcikKayitVar();
        if (hesaplasildi) revert ZatenHesaplasildi();
        hesaplasildi = true;
        hakSahibi = aktifSayisi;
        if (hakSahibi > 0) {
            pay = kasa / hakSahibi;
            artik = kasa - pay * hakSahibi;
        } else {
            pay = 0;
            artik = kasa; // never sent to the admin; reported separately
        }
        emit Hesaplasma(kasa, hakSahibi, pay, artik);
    }

    /// @notice Each non-defaulted member claims the frozen share once. Claim order never changes the amount.
    function payCek() external nonReentrant {
        if (!hesaplasildi) revert HesaplasmaYok();
        Uye storage m = uyeler[msg.sender];
        if (m.no == 0) revert UyeDegil();
        if (!m.aktif || m.cekti) revert CekimYok();
        m.cekti = true;
        kasa -= pay;
        token.safeTransfer(msg.sender, pay);
        emit Cekildi(msg.sender, pay);
    }

    // ---------------------------------------------------------------- Views

    function uyeSayisi() external view returns (uint256) {
        return uyeListesi.length;
    }

    function tumUyeler() external view returns (address[] memory) {
        return uyeListesi;
    }
}
