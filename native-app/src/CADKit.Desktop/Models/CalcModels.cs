using System.Collections.Generic;

namespace CADKit.Desktop.Models;

public sealed record InsolvencyInput(
    double BalanceEur,
    double DailyUpkeepEur,
    double DailyLoanRateEur,
    int OrgBonusPercent,
    bool RestModeActive);

public sealed record InsolvencyResult(
    int InsolvencyLimitEur,
    int BonusReliefEur,
    int EffectiveDailyCostEur,
    int NetDailyBalanceEur,
    int DispoBufferEur,
    int? DaysToInsolvency,
    string Status, // "solvent" | "warning" | "critical"
    string StatusLabel);

public sealed record HoseCalculationInput(
    double TotalHoseLengthM,
    bool DoubleLine,
    double FlowRateLMin,
    double PumpPressureBar);

public sealed record HoseCalculationResult(
    int TotalHoseLengthM,
    int EffectiveRadiusM,
    int BHoseCount20m,
    double PressureLossBar,
    double RemainingPressureBar,
    bool BoosterPumpNeeded,
    string Status); // "ok" | "warn"

public sealed class ModuleSlotVehicle
{
    public string Id { get; init; } = string.Empty;
    public string Callsign { get; init; } = string.Empty;
    public string Type { get; init; } = string.Empty;
    public string Station { get; init; } = string.Empty;
    public OrganizationType Org { get; init; }
    public int FmsStatus { get; init; } = 2;
    public int MaxSlots { get; init; } = 2;
    public List<string> DefaultModules { get; init; } = new();
    public int DailyUpkeepEur { get; init; }
    public int? HoseLengthM { get; init; }
}

public sealed record ModuleSlotAudit(
    int UsedSlots,
    int MaxSlots,
    int RemainingSlots,
    bool HasConflict,
    string Message);

public sealed record UpkeepPreset(
    string Id,
    string Name,
    int BuildCostEur,
    int DailyUpkeepEur,
    string Note);

public sealed class CalcStateSnapshot
{
    public string ActiveTab { get; set; } = "finance";
    public double BalanceEur { get; set; } = 92500;
    public double DailyUpkeepEur { get; set; } = 17500;
    public double DailyLoanRateEur { get; set; } = 0;
    public int OrgBonusPercent { get; set; } = 0;
    public bool RestModeActive { get; set; }

    public double TotalHoseLengthM { get; set; } = 550;
    public bool DoubleLine { get; set; } = true;
    public double FlowRateLMin { get; set; } = 200;
    public double PumpPressureBar { get; set; } = 8;

    public Dictionary<string, List<string>> VehicleModules { get; set; } = new();
}