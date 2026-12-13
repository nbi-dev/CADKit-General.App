using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.Primitives;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Media;
using CADKit.Desktop.Models;
using CADKit.Desktop.Services;

namespace CADKit.Desktop.Views.Modules;

public partial class CalcView : UserControl
{
    private static readonly CultureInfo De = CultureInfo.GetCultureInfo("de-DE");

    private bool _isInitializing = true;
    private bool _suppressSync;

    private string _activeTab = "finance";
    private double _balanceEur = 92500;
    private double _dailyUpkeepEur = 17500;
    private double _dailyLoanRateEur = 0;
    private int _orgBonusPercent = 0;
    private bool _restModeActive;

    private double _totalHoseLengthM = 550;
    private bool _doubleLine = true;
    private double _flowRateLMin = 200;
    private double _pumpPressureBar = 8;

    private string _modulesOrgFilter = "ALLE";
    private Dictionary<string, List<string>> _vehicleModules = new();

    public CalcView()
    {
        InitializeComponent();

        BuildUpkeepPresetButtons();
        LoadPersistedState();

        _isInitializing = false;
        SyncInputsFromState();
        RefreshAllViews(saveState: false);
    }

    private void LoadPersistedState()
    {
        var snap = CalcMath.LoadCalcState();
        _activeTab = snap.ActiveTab is "hose" or "modules" ? snap.ActiveTab : "finance";
        _balanceEur = Math.Clamp(snap.BalanceEur, -50000, 500000);
        _dailyUpkeepEur = Math.Clamp(snap.DailyUpkeepEur, 0, 100000);
        _dailyLoanRateEur = Math.Clamp(snap.DailyLoanRateEur, 0, 50000);
        _orgBonusPercent = snap.OrgBonusPercent is 15 or 30 ? snap.OrgBonusPercent : 0;
        _restModeActive = snap.RestModeActive;

        _totalHoseLengthM = Math.Clamp(snap.TotalHoseLengthM, 0, 2000);
        _doubleLine = snap.DoubleLine;
        _flowRateLMin = Math.Clamp(snap.FlowRateLMin, 100, 2400);
        _pumpPressureBar = Math.Clamp(snap.PumpPressureBar, 4, 12);

        _vehicleModules = snap.VehicleModules is { Count: > 0 }
            ? snap.VehicleModules.ToDictionary(kv => kv.Key, kv => new List<string>(kv.Value))
            : CalcMath.CreateDefaultVehicleModules();
    }

    private void SaveCurrentState()
    {
        if (_isInitializing)
            return;

        CalcMath.SaveCalcState(new CalcStateSnapshot
        {
            ActiveTab = _activeTab,
            BalanceEur = _balanceEur,
            DailyUpkeepEur = _dailyUpkeepEur,
            DailyLoanRateEur = _dailyLoanRateEur,
            OrgBonusPercent = _orgBonusPercent,
            RestModeActive = _restModeActive,
            TotalHoseLengthM = _totalHoseLengthM,
            DoubleLine = _doubleLine,
            FlowRateLMin = _flowRateLMin,
            PumpPressureBar = _pumpPressureBar,
            VehicleModules = _vehicleModules.ToDictionary(kv => kv.Key, kv => new List<string>(kv.Value))
        });
    }

    private void BuildUpkeepPresetButtons()
    {
        UpkeepPresetsGrid.Children.Clear();
        for (var i = 0; i < CalcMath.UpkeepPresets.Count; i++)
        {
            var preset = CalcMath.UpkeepPresets[i];
            var col = i % 2;
            var row = i / 2;

            var topRow = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
            var nameBlock = new TextBlock
            {
                Text = preset.Name,
                FontSize = 12,
                FontWeight = FontWeight.SemiBold,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            nameBlock.Classes.Add("kc-primary");

            var costBlock = new TextBlock
            {
                Text = $"+{CalcMath.FormatCurrencyDE(preset.DailyUpkeepEur)}/d",
                FontSize = 11.5,
                FontWeight = FontWeight.SemiBold,
                Foreground = SolidColorBrush.Parse("#60A5FA")
            };
            costBlock.Classes.Add("mono");
            Grid.SetColumn(costBlock, 1);

            topRow.Children.Add(nameBlock);
            topRow.Children.Add(costBlock);

            var noteBlock = new TextBlock
            {
                Text = $"Bau: {CalcMath.FormatCurrencyDE(preset.BuildCostEur)} · {preset.Note}",
                FontSize = 10.5,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            noteBlock.Classes.Add("kc-muted");

            var stack = new StackPanel { Spacing = 3 };
            stack.Children.Add(topRow);
            stack.Children.Add(noteBlock);

            var btn = new Button
            {
                Content = stack,
                Tag = preset,
                Margin = new Thickness(col == 0 ? 0 : 4, row == 0 ? 0 : 4, col == 0 ? 4 : 0, row == 0 ? 4 : 0)
            };
            btn.Classes.Add("calc-preset-btn");
            btn.Click += OnUpkeepPresetClick;
            UpkeepPresetsGrid.Children.Add(btn);
        }
    }

    private void SyncInputsFromState()
    {
        _suppressSync = true;
        try
        {
            BalanceSlider.Value = _balanceEur;
            BalanceBox.Text = CalcMath.FormatNumberDE(_balanceEur, 0);

            UpkeepSlider.Value = _dailyUpkeepEur;
            UpkeepBox.Text = CalcMath.FormatNumberDE(_dailyUpkeepEur, 0);

            LoanSlider.Value = _dailyLoanRateEur;
            LoanBox.Text = CalcMath.FormatNumberDE(_dailyLoanRateEur, 0);

            RestModeCheck.IsChecked = _restModeActive;

            HoseLengthSlider.Value = _totalHoseLengthM;
            HoseLengthBox.Text = CalcMath.FormatNumberDE(_totalHoseLengthM, 0);

            FlowRateSlider.Value = _flowRateLMin;
            FlowRateBox.Text = CalcMath.FormatNumberDE(_flowRateLMin, 0);

            PumpPressureSlider.Value = _pumpPressureBar;
            PumpPressureBox.Text = CalcMath.FormatNumberDE(_pumpPressureBar, 1);
        }
        finally
        {
            _suppressSync = false;
        }
    }

    private void RefreshAllViews(bool saveState = true)
    {
        // Tabs umschalten
        foreach (var btn in CalcTabsStack.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == _activeTab);
        }

        FinanceTabPanel.IsVisible = _activeTab == "finance";
        HoseTabPanel.IsVisible = _activeTab == "hose";
        ModulesTabPanel.IsVisible = _activeTab == "modules";

        RefreshFinanceView();
        RefreshHoseView();
        RefreshModulesView();

        if (saveState)
            SaveCurrentState();
    }

    private void RefreshFinanceView()
    {
        foreach (var btn in OrgBonusGrid.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == _orgBonusPercent.ToString(CultureInfo.InvariantCulture));
        }

        var result = CalcMath.EvaluateInsolvency(new InsolvencyInput(
            _balanceEur, _dailyUpkeepEur, _dailyLoanRateEur, _orgBonusPercent, _restModeActive));

        var statusClass = result.Status switch
        {
            "critical" => "danger",
            "warning" => "warn",
            _ => "ok"
        };

        FinanceStatusText.Text = result.StatusLabel;
        SetStatusClass(FinanceStatusBadge, statusClass);
        SetStatusClass(FinanceStatusText, statusClass);
        SetStatusClass(DaysToInsolvencyText, statusClass);
        SetStatusClass(FinanceFillBar, statusClass);

        DaysToInsolvencyText.Text = result.DaysToInsolvency is null
            ? "Unbegrenzt"
            : result.DaysToInsolvency == 1
                ? "1 Tag"
                : $"{CalcMath.FormatNumberDE(result.DaysToInsolvency.Value, 0)} Tage";

        FinanceSummaryHint.Text = result.DaysToInsolvency is null
            ? "Keine laufenden Tageskosten – dein Kontostand bleibt stabil."
            : result.DispoBufferEur <= 0
                ? "Die Insolvenzgrenze von -50.000 € ist erreicht oder unterschritten."
                : $"Puffer reicht bei {CalcMath.FormatCurrencyDE(result.EffectiveDailyCostEur)}/Tag bis zur -50.000-€-Grenze.";

        var barPct = result.DaysToInsolvency is null
            ? 100.0
            : Math.Clamp((result.DaysToInsolvency.Value / 14.0) * 100.0, 2.0, 100.0);
        if (result.DispoBufferEur <= 0)
            barPct = 0.0;

        FinanceTrackGrid.ColumnDefinitions[0].Width = new GridLength(barPct, GridUnitType.Star);
        FinanceTrackGrid.ColumnDefinitions[1].Width = new GridLength(Math.Max(0.0, 100.0 - barPct), GridUnitType.Star);

        DispoBufferText.Text = CalcMath.FormatCurrencyDE(result.DispoBufferEur);
        EffectiveCostText.Text = CalcMath.FormatCurrencyDE(result.EffectiveDailyCostEur);
        NetDailyText.Text = CalcMath.FormatCurrencyDE(result.NetDailyBalanceEur);
        BonusReliefText.Text = _restModeActive
            ? "Ruhemodus"
            : CalcMath.FormatCurrencyDE(result.BonusReliefEur, showPlus: true);
    }

    private void RefreshHoseView()
    {
        foreach (var btn in LineModeGrid.Children.OfType<Button>())
        {
            var isDoubleBtn = btn.Tag?.ToString() == "double";
            btn.Classes.Set("active", isDoubleBtn == _doubleLine);
        }

        var result = CalcMath.EvaluateHoseLine(new HoseCalculationInput(
            _totalHoseLengthM, _doubleLine, _flowRateLMin, _pumpPressureBar));

        var statusClass = result.BoosterPumpNeeded ? "warn" : "ok";
        HoseStatusText.Text = result.BoosterPumpNeeded ? "Verstärkerpumpe nötig" : "Förderung stabil";

        SetStatusClass(HoseStatusBadge, statusClass);
        SetStatusClass(HoseStatusText, statusClass);
        SetStatusClass(HoseFillBar, statusClass);
        SetStatusClass(RemainingPressureText, statusClass);
        SetStatusClass(BoosterText, statusClass);

        HoseRadiusText.Text = CalcMath.FormatLengthDE(result.EffectiveRadiusM);
        HoseSummaryHint.Text = _doubleLine
            ? $"Doppelleitung aus {CalcMath.FormatLengthDE(result.TotalHoseLengthM)} Gesamtlänge bei {CalcMath.FormatFlowDE(_flowRateLMin)}."
            : $"Einzelleitung nutzt volle {CalcMath.FormatLengthDE(result.TotalHoseLengthM)} bei {CalcMath.FormatFlowDE(_flowRateLMin)}.";

        var reservePct = _pumpPressureBar > 0
            ? Math.Clamp((result.RemainingPressureBar / _pumpPressureBar) * 100.0, 0.0, 100.0)
            : 0.0;
        HoseTrackGrid.ColumnDefinitions[0].Width = new GridLength(reservePct, GridUnitType.Star);
        HoseTrackGrid.ColumnDefinitions[1].Width = new GridLength(Math.Max(0.0, 100.0 - reservePct), GridUnitType.Star);

        HoseCountText.Text = $"{CalcMath.FormatNumberDE(result.BHoseCount20m, 0)} Stück";
        PressureLossText.Text = CalcMath.FormatBarDE(result.PressureLossBar);
        RemainingPressureText.Text = CalcMath.FormatBarDE(result.RemainingPressureBar);
        BoosterText.Text = result.BoosterPumpNeeded ? "Erforderlich" : "Nicht nötig";
    }

    private void RefreshModulesView()
    {
        foreach (var btn in ModulesOrgFilterStack.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == _modulesOrgFilter);
        }

        var totalConflicts = CalcMath.SampleVehicles.Count(v =>
        {
            var mods = _vehicleModules.GetValueOrDefault(v.Id) ?? new List<string>();
            return CalcMath.AuditModuleSlots(v.MaxSlots, mods).HasConflict;
        });

        var conflictStatus = totalConflicts > 0 ? "danger" : "ok";
        ModulesConflictText.Text = totalConflicts == 0
            ? "Alle Slots konfliktfrei"
            : totalConflicts == 1
                ? "1 Slot-Konflikt erkannt"
                : $"{totalConflicts} Slot-Konflikte erkannt";
        SetStatusClass(ModulesConflictBadge, conflictStatus);
        SetStatusClass(ModulesConflictText, conflictStatus);

        var filtered = CalcMath.SampleVehicles
            .Where(v => _modulesOrgFilter == "ALLE" || string.Equals(v.Org.ToString(), _modulesOrgFilter, StringComparison.OrdinalIgnoreCase))
            .ToList();

        VehiclesListStack.Children.Clear();
        foreach (var vehicle in filtered)
        {
            var equipped = _vehicleModules.GetValueOrDefault(vehicle.Id) ?? new List<string>();
            var audit = CalcMath.AuditModuleSlots(vehicle.MaxSlots, equipped);

            var card = new Border
            {
                Padding = new Thickness(18, 15)
            };
            card.Classes.Add("kc-panel");

            var cardStack = new StackPanel { Spacing = 12 };

            // Kopfzeile: Fahrzeugname + Audit-Badge
            var headerGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };

            var titleStack = new StackPanel { Spacing = 2 };
            var nameRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8 };

            var orgColor = vehicle.Org switch
            {
                OrganizationType.FW => "#EF4444",
                OrganizationType.RD => "#22C55E",
                _ => "#3B82F6"
            };
            var orgPill = new Border
            {
                Background = new SolidColorBrush(Color.FromArgb(36, Color.Parse(orgColor).R, Color.Parse(orgColor).G, Color.Parse(orgColor).B)),
                BorderBrush = new SolidColorBrush(Color.FromArgb(95, Color.Parse(orgColor).R, Color.Parse(orgColor).G, Color.Parse(orgColor).B)),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(6),
                Padding = new Thickness(7, 2),
                VerticalAlignment = VerticalAlignment.Center,
                Child = new TextBlock
                {
                    Text = vehicle.Org.ToString(),
                    FontSize = 10,
                    FontWeight = FontWeight.Bold,
                    Foreground = SolidColorBrush.Parse(orgColor)
                }
            };

            var callsignText = new TextBlock
            {
                Text = vehicle.Callsign,
                FontSize = 14.5,
                FontWeight = FontWeight.SemiBold,
                VerticalAlignment = VerticalAlignment.Center
            };
            callsignText.Classes.Add("kc-primary");

            nameRow.Children.Add(orgPill);
            nameRow.Children.Add(callsignText);

            var metaText = new TextBlock
            {
                Text = $"{vehicle.Type} · {vehicle.Station} · FMS {vehicle.FmsStatus} · Unterhalt {CalcMath.FormatCurrencyDE(vehicle.DailyUpkeepEur)}/d",
                FontSize = 11.5
            };
            metaText.Classes.Add("kc-muted");

            titleStack.Children.Add(nameRow);
            titleStack.Children.Add(metaText);
            Grid.SetColumn(titleStack, 0);

            var auditClass = audit.HasConflict ? "danger" : audit.RemainingSlots == 0 ? "warn" : "ok";
            var auditText = new TextBlock
            {
                Text = audit.Message,
                FontSize = 11,
                FontWeight = FontWeight.SemiBold
            };
            auditText.Classes.Add("gis-status-text");
            auditText.Classes.Add(auditClass);

            var auditBadge = new Border
            {
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(999),
                Padding = new Thickness(10, 4),
                VerticalAlignment = VerticalAlignment.Center,
                Child = auditText
            };
            auditBadge.Classes.Add("gis-status-badge");
            auditBadge.Classes.Add(auditClass);
            Grid.SetColumn(auditBadge, 1);

            headerGrid.Children.Add(titleStack);
            headerGrid.Children.Add(auditBadge);
            cardStack.Children.Add(headerGrid);

            // Modul-Chips (WrapPanel)
            var catalog = CalcMath.AvailableModules.TryGetValue(vehicle.Org, out var orgMods)
                ? orgMods.Union(equipped).Distinct().ToList()
                : equipped;

            var wrap = new WrapPanel { Orientation = Orientation.Horizontal };
            foreach (var modName in catalog)
            {
                var isEquipped = equipped.Contains(modName);
                var chip = new Button
                {
                    Content = isEquipped ? $"✓ {modName}" : modName,
                    Tag = (vehicle.Id, modName)
                };
                chip.Classes.Add("calc-chip");
                if (isEquipped)
                {
                    chip.Classes.Add("equipped");
                    if (audit.HasConflict)
                        chip.Classes.Add("conflict");
                }
                chip.Click += OnToggleVehicleModuleClick;
                wrap.Children.Add(chip);
            }

            cardStack.Children.Add(wrap);
            card.Child = cardStack;
            VehiclesListStack.Children.Add(card);
        }
    }

    private static void SetStatusClass(StyledElement control, string activeStatus)
    {
        control.Classes.Set("ok", activeStatus == "ok");
        control.Classes.Set("warn", activeStatus == "warn");
        control.Classes.Set("danger", activeStatus == "danger");
    }

    // --- Event-Handler ---

    private void OnTabClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn)
            return;

        _activeTab = btn.Tag?.ToString() ?? "finance";
        RefreshAllViews();
    }

    private void OnFinanceSliderChanged(object? sender, RangeBaseValueChangedEventArgs e)
    {
        if (_isInitializing || _suppressSync)
            return;

        _balanceEur = Math.Round(BalanceSlider.Value);
        _dailyUpkeepEur = Math.Round(UpkeepSlider.Value);
        _dailyLoanRateEur = Math.Round(LoanSlider.Value);

        SyncInputsFromState();
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnFinanceTextKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
        {
            CommitFinanceInputs();
        }
    }

    private void OnFinanceTextLostFocus(object? sender, RoutedEventArgs e)
    {
        CommitFinanceInputs();
    }

    private void CommitFinanceInputs()
    {
        if (_isInitializing || _suppressSync)
            return;

        if (TryParseGermanNumber(BalanceBox.Text, allowNegative: true, out var bal))
            _balanceEur = Math.Clamp(Math.Round(bal), -50000, 500000);
        if (TryParseGermanNumber(UpkeepBox.Text, allowNegative: false, out var upkeep))
            _dailyUpkeepEur = Math.Clamp(Math.Round(upkeep), 0, 100000);
        if (TryParseGermanNumber(LoanBox.Text, allowNegative: false, out var loan))
            _dailyLoanRateEur = Math.Clamp(Math.Round(loan), 0, 50000);

        SyncInputsFromState();
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnOrgBonusClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || !int.TryParse(btn.Tag?.ToString(), out var pct))
            return;

        _orgBonusPercent = pct is 15 or 30 ? pct : 0;
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnRestModeChanged(object? sender, RoutedEventArgs e)
    {
        if (_isInitializing || _suppressSync)
            return;

        _restModeActive = RestModeCheck.IsChecked == true;
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnUpkeepPresetClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not UpkeepPreset preset)
            return;

        _dailyUpkeepEur = Math.Clamp(_dailyUpkeepEur + preset.DailyUpkeepEur, 0, 100000);
        SyncInputsFromState();
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnResetFinanceClick(object? sender, RoutedEventArgs e)
    {
        _balanceEur = 92500;
        _dailyUpkeepEur = 17500;
        _dailyLoanRateEur = 0;
        _orgBonusPercent = 0;
        _restModeActive = false;

        SyncInputsFromState();
        RefreshFinanceView();
        SaveCurrentState();
    }

    private void OnLineModeClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn)
            return;

        _doubleLine = btn.Tag?.ToString() == "double";
        RefreshHoseView();
        SaveCurrentState();
    }

    private void OnHoseSliderChanged(object? sender, RangeBaseValueChangedEventArgs e)
    {
        if (_isInitializing || _suppressSync)
            return;

        _totalHoseLengthM = Math.Round(HoseLengthSlider.Value);
        _flowRateLMin = Math.Round(FlowRateSlider.Value);
        _pumpPressureBar = Math.Round(PumpPressureSlider.Value, 1);

        SyncInputsFromState();
        RefreshHoseView();
        SaveCurrentState();
    }

    private void OnHoseTextKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
        {
            CommitHoseInputs();
        }
    }

    private void OnHoseTextLostFocus(object? sender, RoutedEventArgs e)
    {
        CommitHoseInputs();
    }

    private void CommitHoseInputs()
    {
        if (_isInitializing || _suppressSync)
            return;

        if (TryParseGermanNumber(HoseLengthBox.Text, allowNegative: false, out var len))
            _totalHoseLengthM = Math.Clamp(Math.Round(len), 0, 2000);
        if (TryParseGermanNumber(FlowRateBox.Text, allowNegative: false, out var flow))
            _flowRateLMin = Math.Clamp(Math.Round(flow), 100, 2400);
        if (TryParseGermanNumber(PumpPressureBox.Text, allowNegative: false, out var bar))
            _pumpPressureBar = Math.Clamp(Math.Round(bar, 1), 4, 12);

        SyncInputsFromState();
        RefreshHoseView();
        SaveCurrentState();
    }

    private void OnHosePresetClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || !double.TryParse(btn.Tag?.ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var meters))
            return;

        _totalHoseLengthM = Math.Clamp(meters, 0, 2000);
        SyncInputsFromState();
        RefreshHoseView();
        SaveCurrentState();
    }

    private void OnResetHoseClick(object? sender, RoutedEventArgs e)
    {
        _totalHoseLengthM = 550;
        _doubleLine = true;
        _flowRateLMin = 200;
        _pumpPressureBar = 8;

        SyncInputsFromState();
        RefreshHoseView();
        SaveCurrentState();
    }

    private void OnModulesOrgFilterClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn)
            return;

        _modulesOrgFilter = btn.Tag?.ToString() ?? "ALLE";
        RefreshModulesView();
    }

    private void OnToggleVehicleModuleClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not ValueTuple<string, string> pair)
            return;

        var (vehicleId, modName) = pair;
        if (!_vehicleModules.TryGetValue(vehicleId, out var list))
        {
            list = new List<string>();
            _vehicleModules[vehicleId] = list;
        }

        if (!list.Remove(modName))
        {
            list.Add(modName);
        }

        RefreshModulesView();
        SaveCurrentState();
    }

    private void OnResetModulesClick(object? sender, RoutedEventArgs e)
    {
        _vehicleModules = CalcMath.CreateDefaultVehicleModules();
        RefreshModulesView();
        SaveCurrentState();
    }

    private static bool TryParseGermanNumber(string? raw, bool allowNegative, out double value)
    {
        value = 0;
        if (string.IsNullOrWhiteSpace(raw))
            return false;

        var cleaned = raw.Trim().Replace(" ", string.Empty).Replace(".", string.Empty);
        if (!allowNegative && cleaned.StartsWith('-'))
            return false;

        return double.TryParse(cleaned, NumberStyles.Float, De, out value) && double.IsFinite(value);
    }
}