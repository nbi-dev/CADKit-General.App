using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class CalcMath
{
    public const int InsolvencyLimitEur = -50000;

    private static readonly CultureInfo De = CultureInfo.GetCultureInfo("de-DE");

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        WriteIndented = true
    };

    private static string StateFilePath => Path.Combine(GisOnlineService.AppDataDir, "calc-state.json");

    public static readonly IReadOnlyList<UpkeepPreset> UpkeepPresets = new[]
    {
        new UpkeepPreset("hospital-1", "Krankenhaus Stufe 1", 25000, 15000, "Hohe Unterhaltsfalle"),
        new UpkeepPreset("fw-main", "Feuer- & Rettungswache", 140000, 4500, "Basis-Stellplätze"),
        new UpkeepPreset("ff-small", "Freiwillige Feuerwehr", 65000, 1200, "Geringe Fixkosten, Ausrückzeit"),
        new UpkeepPreset("pol-station", "Polizeiwache", 110000, 3800, "Streifen- & Kriminaldienst")
    };

    public static readonly IReadOnlyList<ModuleSlotVehicle> SampleVehicles = new[]
    {
        new ModuleSlotVehicle
        {
            Id = "gwg-1",
            Callsign = "Florian Beckum 1 GW-G 1",
            Type = "GW-G",
            Station = "Feuer- und Rettungswache Beckum",
            Org = OrganizationType.FW,
            FmsStatus = 2,
            MaxSlots = 2,
            DefaultModules = new List<string> { "CSA-Satz", "Dekon-P", "Mess-Kit" },
            DailyUpkeepEur = 2400,
            HoseLengthM = 120
        },
        new ModuleSlotVehicle
        {
            Id = "hlf20-1",
            Callsign = "Florian Beckum 1 HLF20 1",
            Type = "HLF 20-1",
            Station = "Feuer- und Rettungswache Beckum",
            Org = OrganizationType.FW,
            FmsStatus = 2,
            MaxSlots = 4,
            DefaultModules = new List<string> { "TH-Satz", "Atemschutz", "B-Schlauch 280 m", "Wärmebild" },
            DailyUpkeepEur = 1850,
            HoseLengthM = 280
        },
        new ModuleSlotVehicle
        {
            Id = "lf20-1",
            Callsign = "Florian Beckum 2 LF20 1",
            Type = "LF 20-1",
            Station = "FF Beckum LZ Neubeckum",
            Org = OrganizationType.FW,
            FmsStatus = 2,
            MaxSlots = 3,
            DefaultModules = new List<string> { "B-Schlauch 270 m", "Atemschutz" },
            DailyUpkeepEur = 1200,
            HoseLengthM = 270
        },
        new ModuleSlotVehicle
        {
            Id = "rtw-1",
            Callsign = "Rettung Beckum 1 RTW 1",
            Type = "RTW",
            Station = "Feuer- und Rettungswache Beckum",
            Org = OrganizationType.RD,
            FmsStatus = 2,
            MaxSlots = 2,
            DefaultModules = new List<string> { "Notfall-EKG", "Beatmung" },
            DailyUpkeepEur = 1650
        },
        new ModuleSlotVehicle
        {
            Id = "nef-1",
            Callsign = "Rettung Beckum 1 NEF 1",
            Type = "NEF",
            Station = "St. Elisabeth-Hospital",
            Org = OrganizationType.RD,
            FmsStatus = 2,
            MaxSlots = 2,
            DefaultModules = new List<string> { "Notarzt-Kit", "Perfusor" },
            DailyUpkeepEur = 1900
        },
        new ModuleSlotVehicle
        {
            Id = "fustw-1",
            Callsign = "Pony 13/31",
            Type = "FuStW",
            Station = "Polizeiwache Beckum",
            Org = OrganizationType.POL,
            FmsStatus = 1,
            MaxSlots = 2,
            DefaultModules = new List<string> { "Verkehrssicherung", "Digitalfunk" },
            DailyUpkeepEur = 1400
        }
    };

    public static readonly IReadOnlyDictionary<OrganizationType, IReadOnlyList<string>> AvailableModules =
        new Dictionary<OrganizationType, IReadOnlyList<string>>
        {
            [OrganizationType.FW] = new[]
            {
                "TH-Satz", "Atemschutz", "Wärmebild", "B-Schlauch 280 m",
                "B-Schlauch 270 m", "CSA-Satz", "Dekon-P", "Mess-Kit", "Ölwehr", "Hochwasser-Pumpe"
            },
            [OrganizationType.RD] = new[]
            {
                "Notfall-EKG", "Beatmung", "Notarzt-Kit", "Perfusor", "Trauma-Kit", "Infektionsschutz"
            },
            [OrganizationType.POL] = new[]
            {
                "Verkehrssicherung", "Digitalfunk", "Tatort-Kit", "Drohne", "Spurensicherung"
            }
        };

    // --- DIN-5008 Formatierer ---

    public static string FormatNumberDE(double value, int decimals = 0)
    {
        return value.ToString($"N{decimals}", De);
    }

    public static string FormatCurrencyDE(double value, bool showPlus = false)
    {
        var rounded = (long)Math.Round(value, MidpointRounding.AwayFromZero);
        var absFormatted = Math.Abs(rounded).ToString("N0", De);
        if (rounded < 0)
            return $"-{absFormatted}\u00A0€";
        if (rounded > 0 && showPlus)
            return $"+{absFormatted}\u00A0€";
        return $"{absFormatted}\u00A0€";
    }

    public static string FormatPercentDE(double percent, int decimals = 1) =>
        $"{FormatNumberDE(percent, decimals)}\u00A0%";

    public static string FormatLengthDE(double meters) =>
        $"{FormatNumberDE(Math.Round(meters, MidpointRounding.AwayFromZero), 0)}\u00A0m";

    public static string FormatFlowDE(double litersPerMin) =>
        $"{FormatNumberDE(Math.Round(litersPerMin, MidpointRounding.AwayFromZero), 0)}\u00A0L/min";

    public static string FormatBarDE(double bar) =>
        $"{FormatNumberDE(bar, 1)}\u00A0bar";

    // --- 1:1 Rechenlogik ---

    public static InsolvencyResult EvaluateInsolvency(InsolvencyInput input)
    {
        var baseUpkeep = Math.Max(0.0, input.DailyUpkeepEur);
        var loanRate = Math.Max(0.0, input.DailyLoanRateEur);

        var bonusRelief = (int)Math.Round((baseUpkeep * input.OrgBonusPercent) / 100.0, MidpointRounding.AwayFromZero);
        var effectiveUpkeep = input.RestModeActive
            ? 0
            : Math.Max(0, (int)Math.Round(baseUpkeep, MidpointRounding.AwayFromZero) - bonusRelief);

        var effectiveDailyCostEur = effectiveUpkeep + (int)Math.Round(loanRate, MidpointRounding.AwayFromZero);
        var netDailyBalanceEur = -effectiveDailyCostEur;
        var dispoBufferEur = (int)Math.Round(input.BalanceEur - InsolvencyLimitEur, MidpointRounding.AwayFromZero);

        int? daysToInsolvency = null;
        if (dispoBufferEur <= 0)
        {
            daysToInsolvency = 0;
        }
        else if (effectiveDailyCostEur > 0)
        {
            daysToInsolvency = (int)Math.Floor(dispoBufferEur / (double)effectiveDailyCostEur);
        }

        string status;
        string statusLabel;
        if (dispoBufferEur <= 0 || (daysToInsolvency is not null && daysToInsolvency <= 2))
        {
            status = "critical";
            statusLabel = dispoBufferEur <= 0 ? "Insolvenz erreicht" : "Kritisch (≤ 2 Tage)";
        }
        else if (daysToInsolvency is not null && daysToInsolvency <= 7)
        {
            status = "warning";
            statusLabel = "Puffer beobachten";
        }
        else
        {
            status = "solvent";
            statusLabel = "Solvent";
        }

        return new InsolvencyResult(
            InsolvencyLimitEur,
            bonusRelief,
            effectiveDailyCostEur,
            netDailyBalanceEur,
            dispoBufferEur,
            daysToInsolvency,
            status,
            statusLabel);
    }

    public static HoseCalculationResult EvaluateHoseLine(HoseCalculationInput input)
    {
        var total = Math.Max(0.0, input.TotalHoseLengthM);
        var effectiveRadiusM = input.DoubleLine
            ? (int)Math.Floor(total / 2.0)
            : (int)Math.Floor(total);
        var bHoseCount20m = (int)Math.Ceiling(total / 20.0);

        var flowFactor = Math.Max(0.2, input.FlowRateLMin / 800.0);
        var pressureLossBar = Math.Round((effectiveRadiusM / 100.0) * 1.1 * flowFactor, 1, MidpointRounding.AwayFromZero);
        var remainingPressureBar = Math.Round(input.PumpPressureBar - pressureLossBar, 1, MidpointRounding.AwayFromZero);
        var boosterPumpNeeded = (input.PumpPressureBar - pressureLossBar) < 2.0 && effectiveRadiusM > 0;

        return new HoseCalculationResult(
            (int)Math.Round(total, MidpointRounding.AwayFromZero),
            effectiveRadiusM,
            bHoseCount20m,
            pressureLossBar,
            remainingPressureBar,
            boosterPumpNeeded,
            boosterPumpNeeded ? "warn" : "ok");
    }

    public static ModuleSlotAudit AuditModuleSlots(int maxSlots, IReadOnlyCollection<string> equippedModules)
    {
        var usedSlots = equippedModules.Count;
        var remainingSlots = maxSlots - usedSlots;
        var hasConflict = usedSlots > maxSlots;

        var message = hasConflict
            ? $"Slot-Konflikt: {usedSlots}/{maxSlots} Module gewählt ({Math.Abs(remainingSlots)} zu viel)"
            : remainingSlots == 0
                ? $"Voll belegt ({usedSlots}/{maxSlots} Slots)"
                : $"{remainingSlots} von {maxSlots} Slots frei";

        return new ModuleSlotAudit(usedSlots, maxSlots, remainingSlots, hasConflict, message);
    }

    public static Dictionary<string, List<string>> CreateDefaultVehicleModules()
    {
        return SampleVehicles.ToDictionary(
            v => v.Id,
            v => new List<string>(v.DefaultModules));
    }

    // --- Lokale Persistenz (%AppData%\CADKit\calc-state.json) ---

    public static CalcStateSnapshot LoadCalcState()
    {
        try
        {
            if (File.Exists(StateFilePath))
            {
                var json = File.ReadAllText(StateFilePath, Encoding.UTF8);
                var loaded = JsonSerializer.Deserialize<CalcStateSnapshot>(json, JsonOptions);
                if (loaded is not null)
                {
                    if (loaded.VehicleModules is null || loaded.VehicleModules.Count == 0)
                    {
                        loaded.VehicleModules = CreateDefaultVehicleModules();
                    }
                    return loaded;
                }
            }
        }
        catch
        {
            // Fallback auf Standardwerte
        }

        return new CalcStateSnapshot
        {
            VehicleModules = CreateDefaultVehicleModules()
        };
    }

    public static void SaveCalcState(CalcStateSnapshot snapshot)
    {
        try
        {
            Directory.CreateDirectory(GisOnlineService.AppDataDir);
            var json = JsonSerializer.Serialize(snapshot, JsonOptions);
            var tmp = StateFilePath + ".tmp";
            File.WriteAllText(tmp, json, Encoding.UTF8);
            File.Move(tmp, StateFilePath, overwrite: true);
        }
        catch
        {
            // Persistenzfehler dürfen UI nicht blockieren
        }
    }
}