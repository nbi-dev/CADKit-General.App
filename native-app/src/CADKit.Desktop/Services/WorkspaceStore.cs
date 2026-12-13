using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Services;

public static class WorkspaceStore
{
    public static readonly string[] SlotIds = { "slot-1", "slot-2", "slot-3", "slot-4", "slot-5" };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true
    };

    private static string WorkspaceFilePath => Path.Combine(GisOnlineService.AppDataDir, "workspace.json");

    private static CadkitWorkspaceState? _cached;

    public static event Action? WorkspaceChanged;

    public static CadkitWorkspaceState GetState()
    {
        if (_cached is not null)
            return _cached;

        _cached = LoadFromDisk();
        return _cached;
    }

    public static int GetSlotNumber(string slotId)
    {
        if (slotId.StartsWith("slot-", StringComparison.OrdinalIgnoreCase) &&
            int.TryParse(slotId[5..], out var num) &&
            num is >= 1 and <= 5)
        {
            return num;
        }
        return 1;
    }

    public static void SetActiveSlot(string slotId)
    {
        if (!SlotIds.Contains(slotId))
            return;

        var state = GetState();
        if (state.ActiveSlotId == slotId)
            return;

        state.ActiveSlotId = slotId;
        Persist(state);
    }

    public static void SaveSlot(string slotId, DispatchSlotData data)
    {
        if (!SlotIds.Contains(slotId))
            return;

        var state = GetState();
        data.Id = slotId;
        data.UpdatedAt = DateTime.UtcNow.ToString("O");
        state.Slots[slotId] = data;
        state.ActiveSlotId = slotId;
        Persist(state);
    }

    public static void ClearSlot(string slotId)
    {
        if (!SlotIds.Contains(slotId))
            return;

        var state = GetState();
        state.Slots[slotId] = null;
        Persist(state);
    }

    public static void RenameSlot(string slotId, string newName)
    {
        var trimmed = newName.Trim();
        if (string.IsNullOrEmpty(trimmed) || !SlotIds.Contains(slotId))
            return;

        var state = GetState();
        if (state.Slots.TryGetValue(slotId, out var slot) && slot is not null)
        {
            slot.Name = trimmed;
            slot.UpdatedAt = DateTime.UtcNow.ToString("O");
            Persist(state);
        }
    }

    public static string ExportWorkspaceJson()
    {
        return JsonSerializer.Serialize(GetState(), JsonOptions);
    }

    public static bool TryImportWorkspaceJson(string json, out string? error)
    {
        error = null;
        try
        {
            var imported = JsonSerializer.Deserialize<CadkitWorkspaceState>(json, JsonOptions);
            if (imported is null)
            {
                error = "Datei enthält keinen gültigen CADKit-Workspace.";
                return false;
            }

            var sanitized = Sanitize(imported);
            _cached = sanitized;
            Persist(sanitized);
            return true;
        }
        catch (Exception ex)
        {
            error = $"Import fehlgeschlagen: {ex.Message}";
            return false;
        }
    }

    public static ParsedFleetResult ConvertSlotToFleetResult(DispatchSlotData slot)
    {
        var header = new FleetHeaderInfo
        {
            MoneyDisplay = string.IsNullOrWhiteSpace(slot.BalanceText) ? null : slot.BalanceText,
            MoneyEur = slot.BalanceNumeric != 0 || !string.IsNullOrWhiteSpace(slot.BalanceText)
                ? slot.BalanceNumeric
                : null,
            DailyCostsDisplay = string.IsNullOrWhiteSpace(slot.DailyCostsText) ? null : slot.DailyCostsText,
            DailyCostsEur = slot.DailyCostsNumeric != 0 || !string.IsNullOrWhiteSpace(slot.DailyCostsText)
                ? slot.DailyCostsNumeric
                : null,
            DispatchLevel = slot.Level,
            DispatchLevelDisplay = slot.Level.HasValue ? $"Level {slot.Level.Value}" : null,
            ReportedStationCount = slot.Stations.Count,
            ReportedTotalVehicles = slot.Vehicles.Count
        };

        var stations = slot.Stations.Select(s => new ParsedStationItem
        {
            Id = s.Id,
            Name = s.Name,
            Level = s.Level,
            Category = s.Category,
            Org = s.Org,
            VehicleCount = s.VehicleCount
        }).ToList();

        var vehicles = slot.Vehicles.Select(v => new ParsedVehicleItem
        {
            Id = v.Id,
            Callsign = v.Callsign,
            Status = v.Status,
            TypeCode = v.Type,
            Org = v.Org,
            StationId = v.StationId,
            StationName = v.StationName,
            IsCustomNamed = v.IsCustomNamed,
            Modules = new List<string>(v.Modules)
        }).ToList();

        return FleetParser.BuildParsedFleetResult(header, stations, vehicles, source: "local");
    }

    public static DispatchSlotData CreateSlotData(
        string slotId,
        ParsedFleetResult result,
        string? customName,
        string rawStationsText,
        string rawVehiclesText)
    {
        var slotNum = GetSlotNumber(slotId);
        var autoName = LeitstelleNamer.GenerateLeitstelleName(result, slotNum);
        var finalName = !string.IsNullOrWhiteSpace(customName) ? customName.Trim() : autoName;

        var balanceText = !string.IsNullOrWhiteSpace(result.Header.MoneyDisplay)
            ? result.Header.MoneyDisplay
            : result.Header.MoneyEur.HasValue
                ? CalcMath.FormatCurrencyDE(result.Header.MoneyEur.Value)
                : string.Empty;

        var costsText = !string.IsNullOrWhiteSpace(result.Header.DailyCostsDisplay)
            ? result.Header.DailyCostsDisplay
            : result.Header.DailyCostsEur.HasValue
                ? CalcMath.FormatCurrencyDE(result.Header.DailyCostsEur.Value)
                : string.Empty;

        return new DispatchSlotData
        {
            Id = slotId,
            Name = finalName,
            AutoGeneratedName = autoName,
            UpdatedAt = DateTime.UtcNow.ToString("O"),
            BalanceText = balanceText,
            BalanceNumeric = result.Header.MoneyEur ?? 0,
            DailyCostsText = costsText,
            DailyCostsNumeric = result.Header.DailyCostsEur ?? 0,
            Level = result.Header.DispatchLevel,
            Stations = result.Stations.Select(s => new StoredSlotStation
            {
                Id = s.Id,
                Name = s.Name,
                Level = s.Level,
                Category = s.Category,
                Org = s.Org,
                VehicleCount = s.VehicleCount
            }).ToList(),
            Vehicles = result.Vehicles.Select(v => new StoredSlotVehicle
            {
                Id = v.Id,
                Callsign = v.Callsign,
                Status = v.Status,
                Type = v.TypeCode,
                Org = v.Org,
                StationId = v.StationId,
                StationName = v.StationName,
                Modules = new List<string>(v.Modules),
                IsCustomNamed = v.IsCustomNamed
            }).ToList(),
            RawStationsText = rawStationsText,
            RawVehiclesText = rawVehiclesText
        };
    }

    public static string FormatTimestampShort(string? iso)
    {
        if (string.IsNullOrWhiteSpace(iso))
            return string.Empty;

        if (DateTime.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dt))
        {
            var local = dt.ToLocalTime();
            return local.ToString("dd.MM. · HH:mm", CultureInfo.GetCultureInfo("de-DE"));
        }

        return string.Empty;
    }

    private static CadkitWorkspaceState LoadFromDisk()
    {
        try
        {
            if (File.Exists(WorkspaceFilePath))
            {
                var json = File.ReadAllText(WorkspaceFilePath, Encoding.UTF8);
                var loaded = JsonSerializer.Deserialize<CadkitWorkspaceState>(json, JsonOptions);
                if (loaded is not null)
                    return Sanitize(loaded);
            }
        }
        catch
        {
            // Fallback auf leeren Workspace
        }

        return Sanitize(new CadkitWorkspaceState());
    }

    private static CadkitWorkspaceState Sanitize(CadkitWorkspaceState raw)
    {
        var clean = new CadkitWorkspaceState
        {
            ActiveSlotId = SlotIds.Contains(raw.ActiveSlotId) ? raw.ActiveSlotId : "slot-1",
            WorkspaceMode = raw.WorkspaceMode == "test" ? "test" : "use",
            TutorialCompleted = raw.TutorialCompleted,
            Couplings = raw.Couplings ?? new CadkitCouplings()
        };

        foreach (var id in SlotIds)
        {
            if (raw.Slots is not null && raw.Slots.TryGetValue(id, out var slot) && slot is not null)
            {
                slot.Id = id;
                slot.Stations ??= new List<StoredSlotStation>();
                slot.Vehicles ??= new List<StoredSlotVehicle>();
                foreach (var veh in slot.Vehicles)
                {
                    veh.Modules ??= new List<string>();
                }
                clean.Slots[id] = slot;
            }
            else
            {
                clean.Slots[id] = null;
            }
        }

        return clean;
    }

    private static void Persist(CadkitWorkspaceState state)
    {
        try
        {
            Directory.CreateDirectory(GisOnlineService.AppDataDir);
            var json = JsonSerializer.Serialize(state, JsonOptions);
            var tmp = WorkspaceFilePath + ".tmp";
            File.WriteAllText(tmp, json, Encoding.UTF8);
            File.Move(tmp, WorkspaceFilePath, overwrite: true);
        }
        catch
        {
            // Persistenzfehler dürfen UI nicht blockieren
        }

        WorkspaceChanged?.Invoke();
    }
}
