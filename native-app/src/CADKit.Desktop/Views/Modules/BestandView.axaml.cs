using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Platform.Storage;
using CADKit.Desktop.Models;
using CADKit.Desktop.Services;

namespace CADKit.Desktop.Views.Modules;

public partial class BestandView : UserControl
{
    private const string CustomTypeSentinel = "__custom__";

    private static readonly string[] StationCategories =
    {
        "Feuer- & Rettungswache",
        "Feuerwache",
        "Freiwillige Feuerwehr",
        "Rettungswache",
        "Krankenhaus / Klinik",
        "Polizeiwache",
        "Sonstige Wache"
    };

    private static readonly string[] VehicleTypePresets =
    {
        "HLF 20", "HLF 10", "LF 20", "LF 10", "TLF 4000", "TLF 3000",
        "DLK 23", "ELW 1", "ELW 2", "RW", "SW 2000", "GW-G", "GW-A",
        "GW-L", "GW-M", "MTW", "KdoW", "RTW", "NEF", "KTW", "ITW",
        "NAW", "RTH", "GW-San", "FuStW", "GruKw", "GefKw", "LeBefKw",
        "Eigener Typ..."
    };

    private static readonly string[] ModuleSuggestions =
    {
        "TH-Satz", "Atemschutz", "Wärmebild", "B-Schlauch 280 m",
        "CSA-Satz", "Dekon-P", "Mess-Kit", "Ölwehr",
        "Notfall-EKG", "Beatmung", "Notarzt-Kit", "Perfusor",
        "Verkehrssicherung", "Digitalfunk", "Drohne"
    };

    private sealed record OptionItem(string Id, string Label)
    {
        public override string ToString() => Label;
    }

    private static readonly OptionItem[] StationOrgOptions =
    {
        new("fw_rd", "Feuer- & Rettungswache (FW + RD)"),
        new("fw", "Feuerwehr (FW)"),
        new("rd", "Rettungsdienst (RD)"),
        new("pol", "Polizei (POL)"),
        new("klinik", "Krankenhaus / Klinik"),
        new("sonstige", "Sonstige")
    };

    private static readonly OptionItem[] VehicleOrgOptions =
    {
        new("fw", "Feuerwehr (FW)"),
        new("rd", "Rettungsdienst (RD)"),
        new("pol", "Polizei (POL)"),
        new("klinik", "Klinik / Notaufnahme"),
        new("sonstige", "Sonstige")
    };

    private static readonly OptionItem[] FmsStatusOptions =
    {
        new("2", "Status 2 – Einsatzbereit auf Wache"),
        new("1", "Status 1 – Einsatzbereit über Funk"),
        new("3", "Status 3 – Einsatz übernommen / Anfahrt"),
        new("4", "Status 4 – Am Einsatzort"),
        new("7", "Status 7 – Patient aufgenommen / Transport"),
        new("8", "Status 8 – Am Transportziel"),
        new("5", "Status 5 – Sprechwunsch"),
        new("6", "Status 6 – Nicht einsatzbereit"),
        new("0", "Status 0 – Notruf / Prio"),
        new("9", "Status 9 – Sonderstatus")
    };

    private static readonly string[] FmsOrder = { "2", "1", "3", "4", "7", "8", "5", "6", "0", "9" };

    private string _activeSlotId = "slot-1";
    private ParsedFleetResult? _currentResult;
    private string _rawStationsText = string.Empty;
    private string _rawVehiclesText = string.Empty;
    private bool _isInImportMode = true;
    private int _wizardStep = 1;

    private FilterOrgId _orgFilter = FilterOrgId.all;
    private string _searchQuery = string.Empty;
    private readonly Dictionary<string, bool> _expandedStations = new();

    private string? _editingStationId;
    private string? _editingVehicleId;
    private List<string> _editingVehicleModules = new();
    private Action? _pendingConfirmAction;
    private bool _suppressComboEvents;

    public BestandView()
    {
        InitializeComponent();

        InitializeEditorDropdowns();
        ActualThemeVariantChanged += (_, _) =>
        {
            RenderSlotBar();
            if (_currentResult is not null && !_isInImportMode)
                RenderDashboard();
        };

        LoadActiveSlotFromStore();
    }

    private void InitializeEditorDropdowns()
    {
        EditStationCategoryCombo.ItemsSource = StationCategories;
        EditStationOrgCombo.ItemsSource = StationOrgOptions;
        EditVehicleTypeCombo.ItemsSource = VehicleTypePresets;
        EditVehicleOrgCombo.ItemsSource = VehicleOrgOptions;
        EditVehicleStatusCombo.ItemsSource = FmsStatusOptions;
    }

    private void LoadActiveSlotFromStore()
    {
        var state = WorkspaceStore.GetState();
        _activeSlotId = state.ActiveSlotId;
        var slot = state.Slots.TryGetValue(_activeSlotId, out var s) ? s : null;

        _expandedStations.Clear();
        _orgFilter = FilterOrgId.all;
        _searchQuery = string.Empty;
        SearchBox.Text = string.Empty;
        HideNotice();

        if (slot is not null)
        {
            _currentResult = WorkspaceStore.ConvertSlotToFleetResult(slot);
            _rawStationsText = slot.RawStationsText;
            _rawVehiclesText = slot.RawVehiclesText;
            _isInImportMode = false;
        }
        else
        {
            _currentResult = null;
            _rawStationsText = string.Empty;
            _rawVehiclesText = string.Empty;
            _isInImportMode = true;
            _wizardStep = 1;
        }

        RawStationsBox.Text = _rawStationsText;
        RawVehiclesBox.Text = _rawVehiclesText;
        UpdateLivePreviews();
        RenderAll();
    }

    private void RenderAll()
    {
        RenderSlotBar();

        ImportWizardPanel.IsVisible = _isInImportMode || _currentResult is null;
        DashboardPanel.IsVisible = !_isInImportMode && _currentResult is not null;

        if (ImportWizardPanel.IsVisible)
        {
            RenderWizardState();
        }
        else if (_currentResult is not null)
        {
            RenderDashboard();
        }
    }

    private void RenderSlotBar()
    {
        var state = WorkspaceStore.GetState();
        SlotBarGrid.Children.Clear();

        for (var i = 0; i < WorkspaceStore.SlotIds.Length; i++)
        {
            var slotId = WorkspaceStore.SlotIds[i];
            var slotNum = WorkspaceStore.GetSlotNumber(slotId);
            var data = state.Slots.TryGetValue(slotId, out var s) ? s : null;
            var isActive = slotId == _activeSlotId;

            var topRow = new Grid { ColumnDefinitions = new ColumnDefinitions("Auto,*,Auto") };
            var numBadge = new Border
            {
                Background = isActive ? GetDynamicBrush("KcAccentBlueSoft") : GetDynamicBrush("KcSurfaceSegmented"),
                BorderBrush = isActive ? GetDynamicBrush("KcAccentBlueBorder") : GetDynamicBrush("KcBorderSubtle"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(6),
                Padding = new Thickness(6, 1),
                Child = new TextBlock
                {
                    Text = $"S{slotNum}",
                    FontSize = 10,
                    FontWeight = FontWeight.Bold,
                    Foreground = isActive ? GetDynamicBrush("KcAccentBlueLight") : GetDynamicBrush("KcTextMuted")
                }
            };
            Grid.SetColumn(numBadge, 0);

            var dateText = new TextBlock
            {
                Text = data is not null ? WorkspaceStore.FormatTimestampShort(data.UpdatedAt) : "Frei",
                FontSize = 10,
                Foreground = GetDynamicBrush("KcTextMuted"),
                VerticalAlignment = VerticalAlignment.Center
            };
            Grid.SetColumn(dateText, 2);

            topRow.Children.Add(numBadge);
            topRow.Children.Add(dateText);

            var nameText = new TextBlock
            {
                Text = data is not null ? data.Name : $"Slot {slotNum}",
                FontSize = 12.5,
                FontWeight = FontWeight.SemiBold,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            nameText.Classes.Add(data is not null ? "kc-primary" : "kc-muted");

            var subText = new TextBlock
            {
                Text = data is not null
                    ? $"{data.Stations.Count} Wachen · {data.Vehicles.Count} Fzg."
                    : "Klicken zum Anlegen",
                FontSize = 11,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            subText.Classes.Add("kc-muted");

            var stack = new StackPanel { Spacing = 4 };
            stack.Children.Add(topRow);
            stack.Children.Add(nameText);
            stack.Children.Add(subText);

            var btn = new Button
            {
                Tag = slotId,
                Content = stack,
                Margin = new Thickness(i == 0 ? 0 : 4, 0, i == WorkspaceStore.SlotIds.Length - 1 ? 0 : 4, 0)
            };
            btn.Classes.Add("slot-card-btn");
            if (isActive)
                btn.Classes.Add("active");
            btn.Click += OnSlotCardClick;

            SlotBarGrid.Children.Add(btn);
        }
    }

    private void RenderWizardState()
    {
        WizardStep1Tab.Classes.Set("active", _wizardStep == 1);
        WizardStep2Tab.Classes.Set("active", _wizardStep == 2);
        WizardStep1Container.IsVisible = _wizardStep == 1;
        WizardStep2Container.IsVisible = _wizardStep == 2;
        CancelImportButton.IsVisible = _currentResult is not null;
    }

    private void RenderDashboard()
    {
        if (_currentResult is null)
            return;

        var state = WorkspaceStore.GetState();
        var slot = state.Slots.TryGetValue(_activeSlotId, out var s) ? s : null;
        var slotNum = WorkspaceStore.GetSlotNumber(_activeSlotId);
        var autoName = slot?.AutoGeneratedName ?? LeitstelleNamer.GenerateLeitstelleName(_currentResult, slotNum);
        var displayName = slot?.Name ?? autoName;

        ActiveSlotNameText.Text = displayName;
        ResetSlotNameButton.IsVisible = !string.Equals(displayName, autoName, StringComparison.Ordinal);

        var updated = slot is not null ? $"Zuletzt gespeichert: {WorkspaceStore.FormatTimestampShort(slot.UpdatedAt)}" : "Lokal aktiv";
        ActiveSlotMetaText.Text = $"Slot {slotNum} · {updated} · {_currentResult.Summary}";

        // KPIs
        KpiMoneyText.Text = !string.IsNullOrWhiteSpace(_currentResult.Header.MoneyDisplay)
            ? _currentResult.Header.MoneyDisplay
            : _currentResult.Header.MoneyEur.HasValue
                ? CalcMath.FormatCurrencyDE(_currentResult.Header.MoneyEur.Value)
                : "–";

        KpiLevelText.Text = _currentResult.Header.DispatchLevel.HasValue
            ? $"Leitstellen-Level: {_currentResult.Header.DispatchLevel.Value}"
            : "Leitstellen-Level: –";

        KpiCostsText.Text = !string.IsNullOrWhiteSpace(_currentResult.Header.DailyCostsDisplay)
            ? _currentResult.Header.DailyCostsDisplay
            : _currentResult.Header.DailyCostsEur.HasValue
                ? CalcMath.FormatCurrencyDE(_currentResult.Header.DailyCostsEur.Value)
                : "–";

        var t = _currentResult.Totals;
        KpiStationsText.Text = CalcMath.FormatNumberDE(t.StationCount, 0);
        var fwSt = t.StationsByOrg.GetValueOrDefault(StationOrgId.fw) + t.StationsByOrg.GetValueOrDefault(StationOrgId.fw_rd);
        var rdSt = t.StationsByOrg.GetValueOrDefault(StationOrgId.rd) + t.StationsByOrg.GetValueOrDefault(StationOrgId.fw_rd);
        var polSt = t.StationsByOrg.GetValueOrDefault(StationOrgId.pol);
        var klinikSt = t.StationsByOrg.GetValueOrDefault(StationOrgId.klinik);
        KpiStationsBreakdownText.Text = $"FW {fwSt} · RD {rdSt} · POL {polSt} · Klinik {klinikSt}";

        KpiVehiclesText.Text = $"{t.AvailableCount} / {t.VehicleCount}";
        var readiness = t.VehicleCount > 0 ? (t.AvailableCount * 100.0) / t.VehicleCount : 0.0;
        KpiReadinessText.Text = $"{CalcMath.FormatPercentDE(readiness)} verfügbar";

        // Org-Filter-Pills aktualisieren
        var hasSonstige = t.StationsByOrg.GetValueOrDefault(StationOrgId.sonstige) > 0 ||
                          t.VehiclesByOrg.GetValueOrDefault(VehicleOrgId.sonstige) > 0;
        OrgFilterSonstigeBtn.IsVisible = hasSonstige;

        foreach (var btn in OrgFilterStack.Children.OfType<Button>())
        {
            btn.Classes.Set("active", string.Equals(btn.Tag?.ToString(), _orgFilter.ToString(), StringComparison.OrdinalIgnoreCase));
        }

        RenderStationsAccordion();
        RenderStatusBreakdown();
        RenderTypeGroups();
    }

    private List<(ParsedStationItem Station, List<ParsedVehicleItem> VisibleVehicles, bool IsReal)> GetFilteredStationRows()
    {
        var rows = new List<(ParsedStationItem, List<ParsedVehicleItem>, bool)>();
        if (_currentResult is null)
            return rows;

        var q = _searchQuery.Trim().ToLowerInvariant();
        var allStations = new List<(ParsedStationItem Station, bool IsReal)>(
            _currentResult.Stations.Select(st => (st, true)));

        var unassigned = _currentResult.Vehicles.Where(v => string.IsNullOrEmpty(v.StationId)).ToList();
        if (unassigned.Count > 0)
        {
            allStations.Add((new ParsedStationItem
            {
                Id = "st-unassigned",
                Name = "Nicht zugeordnete Fahrzeuge",
                Category = "Ohne Wache",
                Org = StationOrgId.sonstige,
                VehicleCount = unassigned.Count,
                Vehicles = unassigned
            }, false));
        }

        foreach (var (station, isReal) in allStations)
        {
            var stationOrgOk = FleetParser.StationMatchesOrgFilter(station.Org, _orgFilter);
            var stationQueryOk = string.IsNullOrEmpty(q) ||
                                 station.Name.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                                 station.Category.Contains(q, StringComparison.OrdinalIgnoreCase);

            var matchingVehicles = station.Vehicles.Where(v =>
            {
                var orgOk = _orgFilter == FilterOrgId.all ||
                            string.Equals(v.Org.ToString(), _orgFilter.ToString(), StringComparison.OrdinalIgnoreCase);
                var queryOk = string.IsNullOrEmpty(q) ||
                              v.Callsign.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                              v.TypeCode.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                              v.Modules.Any(m => m.Contains(q, StringComparison.OrdinalIgnoreCase));
                return orgOk && queryOk;
            }).ToList();

            var include = (stationOrgOk && stationQueryOk && (string.IsNullOrEmpty(q) || station.Vehicles.Count == 0 || matchingVehicles.Count > 0)) ||
                          matchingVehicles.Count > 0;

            if (include)
            {
                var visible = !string.IsNullOrEmpty(q) || _orgFilter != FilterOrgId.all
                    ? matchingVehicles
                    : station.Vehicles;
                rows.Add((station, visible, isReal));
            }
        }

        return rows;
    }

    private void RenderStationsAccordion()
    {
        StationsListStack.Children.Clear();
        var rows = GetFilteredStationRows();
        FilteredStationsCountText.Text = $"{rows.Count} angezeigt";

        var allOpen = rows.Count > 0 && rows.All(r => _expandedStations.TryGetValue(r.Station.Id, out var o) && o);
        ToggleAllStationsButton.Content = allOpen ? "Alle zuklappen" : "Alle aufklappen";

        if (rows.Count == 0)
        {
            var empty = new Border
            {
                Padding = new Thickness(18),
                Child = new TextBlock
                {
                    Text = "Keine Wachen oder Fahrzeuge für den aktuellen Filter gefunden.",
                    FontSize = 12.5,
                    Foreground = GetDynamicBrush("KcTextMuted")
                }
            };
            empty.Classes.Add("kc-panel");
            StationsListStack.Children.Add(empty);
            return;
        }

        foreach (var (station, visibleVehicles, isReal) in rows)
        {
            var isExpanded = _expandedStations.TryGetValue(station.Id, out var exp) && exp;
            var availCount = visibleVehicles.Count(v => FleetParser.IsAvailableFmsStatus(v.Status));
            var (orgLabel, orgHex) = GetStationOrgVisual(station.Org);

            var card = new Border { ClipToBounds = true };
            card.Classes.Add("kc-panel");

            var cardStack = new StackPanel();

            // Header-Zeile
            var headerGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("Auto,10,*,Auto,Auto") };

            var orgPill = CreateColorPill(orgLabel, orgHex);
            Grid.SetColumn(orgPill, 0);

            var titleStack = new StackPanel { Spacing = 1, VerticalAlignment = VerticalAlignment.Center };
            var nameBlock = new TextBlock
            {
                Text = station.Name,
                FontSize = 13.5,
                FontWeight = FontWeight.SemiBold,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            nameBlock.Classes.Add("kc-primary");

            var levelStr = station.Level.HasValue ? $" · Level {station.Level.Value}" : string.Empty;
            var subBlock = new TextBlock
            {
                Text = $"{station.Category}{levelStr} · {availCount}/{visibleVehicles.Count} verfügbar",
                FontSize = 11
            };
            subBlock.Classes.Add("kc-muted");

            titleStack.Children.Add(nameBlock);
            titleStack.Children.Add(subBlock);
            Grid.SetColumn(titleStack, 2);

            var chevron = new TextBlock
            {
                Text = isExpanded ? "▾" : "▸",
                FontSize = 13,
                Foreground = GetDynamicBrush("KcTextMuted"),
                VerticalAlignment = VerticalAlignment.Center,
                Margin = new Thickness(8, 0, 4, 0)
            };
            Grid.SetColumn(chevron, 3);

            headerGrid.Children.Add(orgPill);
            headerGrid.Children.Add(titleStack);
            headerGrid.Children.Add(chevron);

            var toggleBtn = new Button
            {
                Tag = station.Id,
                Content = headerGrid
            };
            toggleBtn.Classes.Add("bestand-station-header");
            toggleBtn.Click += OnToggleSingleStationClick;

            var topContainer = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
            Grid.SetColumn(toggleBtn, 0);
            topContainer.Children.Add(toggleBtn);

            if (isReal)
            {
                var actions = new StackPanel
                {
                    Orientation = Orientation.Horizontal,
                    Spacing = 4,
                    VerticalAlignment = VerticalAlignment.Center,
                    Margin = new Thickness(0, 0, 10, 0)
                };

                var addVehBtn = new Button
                {
                    Tag = station.Id,
                    Content = "+ Fzg",
                    Padding = new Thickness(7, 3),
                    FontSize = 10.5
                };
                addVehBtn.Classes.Add("gis-action-btn");
                addVehBtn.Click += OnAddVehicleToStationClick;

                var editBtn = new Button
                {
                    Tag = station,
                    Content = "Bearbeiten",
                    Padding = new Thickness(7, 3),
                    FontSize = 10.5
                };
                editBtn.Classes.Add("gis-action-btn");
                editBtn.Click += OnEditStationClick;

                var delBtn = new Button
                {
                    Tag = station,
                    Content = "✕",
                    Padding = new Thickness(7, 3),
                    FontSize = 10.5
                };
                delBtn.Classes.Add("bestand-danger-btn");
                delBtn.Click += OnRequestDeleteStationClick;

                actions.Children.Add(addVehBtn);
                actions.Children.Add(editBtn);
                actions.Children.Add(delBtn);
                Grid.SetColumn(actions, 1);
                topContainer.Children.Add(actions);
            }

            cardStack.Children.Add(topContainer);

            // Aufgeklappte Fahrzeugliste
            if (isExpanded)
            {
                cardStack.Children.Add(new Border
                {
                    Height = 1,
                    Background = GetDynamicBrush("KcBorderSubtle")
                });

                var bodyStack = new StackPanel
                {
                    Spacing = 6,
                    Margin = new Thickness(12, 10, 12, 12)
                };

                if (visibleVehicles.Count == 0)
                {
                    bodyStack.Children.Add(new TextBlock
                    {
                        Text = "Keine Fahrzeuge an dieser Wache.",
                        FontSize = 11.5,
                        Foreground = GetDynamicBrush("KcTextMuted"),
                        Margin = new Thickness(4, 2)
                    });
                }
                else
                {
                    foreach (var veh in visibleVehicles)
                    {
                        bodyStack.Children.Add(CreateVehicleRow(veh));
                    }
                }

                cardStack.Children.Add(bodyStack);
            }

            card.Child = cardStack;
            StationsListStack.Children.Add(card);
        }
    }

    private Border CreateVehicleRow(ParsedVehicleItem veh)
    {
        var (fmsHex, fmsText) = GetFmsVisual(veh.Status);
        var (vOrgLabel, vOrgHex) = GetVehicleOrgVisual(veh.Org);

        var rowBorder = new Border
        {
            Background = GetDynamicBrush("KcSurfaceTile"),
            BorderBrush = GetDynamicBrush("KcBorderSubtle"),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(10),
            Padding = new Thickness(10, 8)
        };

        var grid = new Grid { ColumnDefinitions = new ColumnDefinitions("Auto,8,*,Auto") };

        var fmsPill = CreateColorPill(fmsText, fmsHex, isMono: true);
        Grid.SetColumn(fmsPill, 0);

        var infoStack = new StackPanel { Spacing = 3, VerticalAlignment = VerticalAlignment.Center };
        var topLine = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 6 };
        var csBlock = new TextBlock
        {
            Text = veh.Callsign,
            FontSize = 12.5,
            FontWeight = FontWeight.SemiBold,
            VerticalAlignment = VerticalAlignment.Center
        };
        csBlock.Classes.Add("kc-primary");

        var typePill = CreateColorPill($"{vOrgLabel} · {veh.TypeCode}", vOrgHex);
        topLine.Children.Add(csBlock);
        topLine.Children.Add(typePill);
        infoStack.Children.Add(topLine);

        if (veh.Modules.Count > 0)
        {
            var modsLine = new TextBlock
            {
                Text = "Module: " + string.Join(" · ", veh.Modules),
                FontSize = 10.5,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            modsLine.Classes.Add("kc-muted");
            infoStack.Children.Add(modsLine);
        }

        Grid.SetColumn(infoStack, 2);

        var actionRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 4, VerticalAlignment = VerticalAlignment.Center };
        var editBtn = new Button
        {
            Tag = veh,
            Content = "Bearbeiten",
            Padding = new Thickness(7, 3),
            FontSize = 10.5
        };
        editBtn.Classes.Add("gis-action-btn");
        editBtn.Click += OnEditVehicleClick;

        var delBtn = new Button
        {
            Tag = veh,
            Content = "✕",
            Padding = new Thickness(7, 3),
            FontSize = 10.5
        };
        delBtn.Classes.Add("bestand-danger-btn");
        delBtn.Click += OnRequestDeleteVehicleClick;

        actionRow.Children.Add(editBtn);
        actionRow.Children.Add(delBtn);
        Grid.SetColumn(actionRow, 3);

        grid.Children.Add(fmsPill);
        grid.Children.Add(infoStack);
        grid.Children.Add(actionRow);

        rowBorder.Child = grid;
        return rowBorder;
    }

    private void RenderStatusBreakdown()
    {
        StatusBreakdownWrap.Children.Clear();
        if (_currentResult is null || _currentResult.Totals.StatusBreakdown.Count == 0)
        {
            StatusBreakdownWrap.Children.Add(new TextBlock
            {
                Text = "Keine Fahrzeuge erfasst.",
                FontSize = 12,
                Foreground = GetDynamicBrush("KcTextMuted")
            });
            return;
        }

        foreach (var status in FmsOrder)
        {
            if (!_currentResult.Totals.StatusBreakdown.TryGetValue(status, out var count) || count <= 0)
                continue;

            var (hex, label) = GetFmsVisual(status);
            var pill = CreateColorPill($"{label}: {count}", hex, isMono: true);
            pill.Margin = new Thickness(0, 0, 6, 6);
            StatusBreakdownWrap.Children.Add(pill);
        }
    }

    private void RenderTypeGroups()
    {
        TypeGroupsStack.Children.Clear();
        if (_currentResult is null)
            return;

        var q = _searchQuery.Trim().ToLowerInvariant();
        var groups = _currentResult.VehicleTypeGroups.Where(g =>
        {
            var orgOk = _orgFilter == FilterOrgId.all ||
                        string.Equals(g.Org.ToString(), _orgFilter.ToString(), StringComparison.OrdinalIgnoreCase);
            var queryOk = string.IsNullOrEmpty(q) ||
                          g.TypeCode.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                          g.SampleCallsigns.Any(cs => cs.Contains(q, StringComparison.OrdinalIgnoreCase));
            return orgOk && queryOk;
        }).ToList();

        TypeGroupsCountText.Text = $"{groups.Count} Typen";

        if (groups.Count == 0)
        {
            TypeGroupsStack.Children.Add(new TextBlock
            {
                Text = "Keine Fahrzeugtypen für den aktuellen Filter.",
                FontSize = 12,
                Foreground = GetDynamicBrush("KcTextMuted")
            });
            return;
        }

        foreach (var grp in groups)
        {
            var (orgLabel, orgHex) = GetVehicleOrgVisual(grp.Org);

            var box = new Border
            {
                Background = GetDynamicBrush("KcSurfaceTile"),
                BorderBrush = GetDynamicBrush("KcBorderSubtle"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(10, 8)
            };

            var stack = new StackPanel { Spacing = 3 };
            var top = new Grid { ColumnDefinitions = new ColumnDefinitions("Auto,8,*,Auto") };
            var pill = CreateColorPill(orgLabel, orgHex);
            Grid.SetColumn(pill, 0);

            var title = new TextBlock
            {
                Text = grp.TypeCode,
                FontSize = 12.5,
                FontWeight = FontWeight.SemiBold,
                VerticalAlignment = VerticalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis
            };
            title.Classes.Add("kc-primary");
            Grid.SetColumn(title, 2);

            var countText = new TextBlock
            {
                Text = $"{grp.AvailableCount}/{grp.Count}",
                FontSize = 12,
                FontWeight = FontWeight.Bold,
                Foreground = GetDynamicBrush("KcAccentBlueLight"),
                VerticalAlignment = VerticalAlignment.Center
            };
            countText.Classes.Add("mono");
            Grid.SetColumn(countText, 3);

            top.Children.Add(pill);
            top.Children.Add(title);
            top.Children.Add(countText);
            stack.Children.Add(top);

            if (grp.SampleCallsigns.Count > 0)
            {
                var sample = new TextBlock
                {
                    Text = string.Join(" · ", grp.SampleCallsigns.Take(3)),
                    FontSize = 10.5,
                    TextTrimming = TextTrimming.CharacterEllipsis
                };
                sample.Classes.Add("kc-muted");
                stack.Children.Add(sample);
            }

            box.Child = stack;
            TypeGroupsStack.Children.Add(box);
        }
    }

    private Border CreateColorPill(string text, string hexColor, bool isMono = false)
    {
        var c = Color.Parse(hexColor);
        var tb = new TextBlock
        {
            Text = text,
            FontSize = 10.5,
            FontWeight = FontWeight.SemiBold,
            Foreground = new SolidColorBrush(c)
        };
        if (isMono)
            tb.Classes.Add("mono");

        return new Border
        {
            Background = new SolidColorBrush(Color.FromArgb(36, c.R, c.G, c.B)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(95, c.R, c.G, c.B)),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(6),
            Padding = new Thickness(7, 2),
            VerticalAlignment = VerticalAlignment.Center,
            Child = tb
        };
    }

    private static (string Label, string Hex) GetStationOrgVisual(StationOrgId org) => org switch
    {
        StationOrgId.fw => ("FW", "#EF4444"),
        StationOrgId.rd => ("RD", "#22C55E"),
        StationOrgId.pol => ("POL", "#3B82F6"),
        StationOrgId.klinik => ("KLINIK", "#F59E0B"),
        StationOrgId.fw_rd => ("FW/RD", "#F97316"),
        _ => ("SONST.", "#94A3B8")
    };

    private static (string Label, string Hex) GetVehicleOrgVisual(VehicleOrgId org) => org switch
    {
        VehicleOrgId.fw => ("FW", "#EF4444"),
        VehicleOrgId.rd => ("RD", "#22C55E"),
        VehicleOrgId.pol => ("POL", "#3B82F6"),
        VehicleOrgId.klinik => ("KLINIK", "#F59E0B"),
        _ => ("SONST.", "#94A3B8")
    };

    private static (string Hex, string Label) GetFmsVisual(string status) => status.Trim() switch
    {
        "1" => ("#22C55E", "S1"),
        "2" => ("#22C55E", "S2"),
        "3" => ("#3B82F6", "S3"),
        "4" => ("#3B82F6", "S4"),
        "7" => ("#F59E0B", "S7"),
        "8" => ("#F59E0B", "S8"),
        "5" => ("#EF4444", "S5"),
        "6" => ("#94A3B8", "S6"),
        "0" => ("#EF4444", "S0"),
        _ => ("#94A3B8", $"S{status}")
    };

    private void PersistActiveFleet(ParsedFleetResult nextResult, string? customNameOverride = null, string? noticeText = null)
    {
        _currentResult = nextResult;
        var existingSlot = WorkspaceStore.GetState().Slots.TryGetValue(_activeSlotId, out var s) ? s : null;

        string? keepCustomName = customNameOverride;
        if (keepCustomName is null && existingSlot is not null &&
            !string.Equals(existingSlot.Name, existingSlot.AutoGeneratedName, StringComparison.Ordinal))
        {
            keepCustomName = existingSlot.Name;
        }

        var slotData = WorkspaceStore.CreateSlotData(
            _activeSlotId,
            nextResult,
            keepCustomName,
            _rawStationsText,
            _rawVehiclesText);

        WorkspaceStore.SaveSlot(_activeSlotId, slotData);
        _isInImportMode = false;

        if (!string.IsNullOrWhiteSpace(noticeText))
            ShowNotice(noticeText, isError: false);

        RenderAll();
    }

    private void ShowNotice(string text, bool isError)
    {
        NoticeBannerText.Text = text;
        NoticeBanner.Classes.Set("ok", !isError);
        NoticeBanner.Classes.Set("danger", isError);
        NoticeBannerText.Classes.Set("ok", !isError);
        NoticeBannerText.Classes.Set("danger", isError);
        NoticeBanner.IsVisible = true;
    }

    private void HideNotice() => NoticeBanner.IsVisible = false;

    private IBrush GetDynamicBrush(string key)
    {
        if (Application.Current?.TryFindResource(key, ActualThemeVariant, out var res) == true &&
            res is IBrush brush)
        {
            return brush;
        }
        return Brushes.Transparent;
    }

    // --- Slot-Wechsel & Wizard-Events ---

    private void OnSlotCardClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string slotId)
            return;

        WorkspaceStore.SetActiveSlot(slotId);
        LoadActiveSlotFromStore();
    }

    private void OnWizardStep1TabClick(object? sender, RoutedEventArgs e)
    {
        _wizardStep = 1;
        RenderWizardState();
    }

    private void OnWizardStep2TabClick(object? sender, RoutedEventArgs e)
    {
        _wizardStep = 2;
        RenderWizardState();
    }

    private void OnCancelImportClick(object? sender, RoutedEventArgs e)
    {
        _isInImportMode = false;
        RenderAll();
    }

    private void OnOpenReimportClick(object? sender, RoutedEventArgs e)
    {
        _isInImportMode = true;
        _wizardStep = 1;
        RawStationsBox.Text = _rawStationsText;
        RawVehiclesBox.Text = _rawVehiclesText;
        UpdateLivePreviews();
        RenderAll();
    }

    private void OnStartManualSlotClick(object? sender, RoutedEventArgs e)
    {
        var emptyResult = FleetParser.BuildParsedFleetResult(
            new FleetHeaderInfo(),
            Array.Empty<ParsedStationItem>(),
            Array.Empty<ParsedVehicleItem>(),
            source: "local",
            customSummary: "Manuell angelegt – füge jetzt deine Wachen und Fahrzeuge hinzu.");

        PersistActiveFleet(emptyResult, noticeText: "Leere Leitstelle im Slot angelegt. Über „+ Wache“ kannst du direkt starten.");
    }

    private void OnRawStationsTextChanged(object? sender, TextChangedEventArgs e)
    {
        _rawStationsText = RawStationsBox.Text ?? string.Empty;
        UpdateLivePreviews();
    }

    private void OnRawVehiclesTextChanged(object? sender, TextChangedEventArgs e)
    {
        _rawVehiclesText = RawVehiclesBox.Text ?? string.Empty;
        UpdateLivePreviews();
    }

    private void UpdateLivePreviews()
    {
        var stPrev = FleetParser.BuildStationsLivePreview(_rawStationsText);
        StationsPreviewText.Text = string.IsNullOrEmpty(stPrev.SummaryText)
            ? (string.IsNullOrWhiteSpace(_rawStationsText) ? "Noch kein Text eingefügt." : "Keine Wachen-Einträge erkannt (erwartet Wachenname + Level X).")
            : $"✓ {stPrev.SummaryText}";

        var vehPrev = FleetParser.BuildVehiclesLivePreview(_rawStationsText, _rawVehiclesText);
        VehiclesPreviewText.Text = string.IsNullOrEmpty(vehPrev.SummaryText)
            ? (string.IsNullOrWhiteSpace(_rawVehiclesText) ? "Füge den Fahrzeug-Text ein oder werte nur Schritt 1 aus." : "Keine Fahrzeuge erkannt (erwartet FMS-Status 0–9 + Funkrufname).")
            : $"✓ {vehPrev.SummaryText}";
    }

    private void OnEvaluateStationsOnlyClick(object? sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(_rawStationsText))
        {
            ShowNotice("Bitte füge zuerst den Text aus dem Wachen-Tab ein.", isError: true);
            return;
        }

        var parsed = FleetParser.ParseFleetImport(_rawStationsText, string.Empty);
        if (parsed.Stations.Count == 0)
        {
            ShowNotice("Es konnten keine Wachen erkannt werden. Prüfe, ob der Wachen-Tab vollständig kopiert wurde.", isError: true);
            return;
        }

        _rawVehiclesText = string.Empty;
        PersistActiveFleet(parsed, noticeText: $"{parsed.Stations.Count} Wachen lokal ausgewertet und gespeichert.");
    }

    private void OnRunLocalEvaluationClick(object? sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(_rawStationsText) && string.IsNullOrWhiteSpace(_rawVehiclesText))
        {
            ShowNotice("Bitte füge mindestens den Wachen- oder Fahrzeug-Text ein.", isError: true);
            return;
        }

        var parsed = FleetParser.ParseFleetImport(_rawStationsText, _rawVehiclesText);
        if (parsed.Stations.Count == 0 && parsed.Vehicles.Count == 0)
        {
            ShowNotice("Keine Wachen oder Fahrzeuge im eingefügten Text erkannt.", isError: true);
            return;
        }

        PersistActiveFleet(parsed, noticeText: parsed.Summary);
    }

    private void OnDismissNoticeClick(object? sender, RoutedEventArgs e) => HideNotice();

    // --- Umbenennen, Filtern & Akkordeon ---

    private void OnStartRenameSlotClick(object? sender, RoutedEventArgs e)
    {
        SlotRenameBox.Text = ActiveSlotNameText.Text ?? string.Empty;
        SlotTitleDisplayRow.IsVisible = false;
        SlotRenameEditRow.IsVisible = true;
        SlotRenameBox.Focus();
    }

    private void OnCancelRenameSlotClick(object? sender, RoutedEventArgs e)
    {
        SlotRenameEditRow.IsVisible = false;
        SlotTitleDisplayRow.IsVisible = true;
    }

    private void OnSlotRenameKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
            CommitRenameSlot();
        else if (e.Key == Key.Escape)
            OnCancelRenameSlotClick(sender, e);
    }

    private void OnCommitRenameSlotClick(object? sender, RoutedEventArgs e) => CommitRenameSlot();

    private void CommitRenameSlot()
    {
        var trimmed = (SlotRenameBox.Text ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(trimmed))
        {
            WorkspaceStore.RenameSlot(_activeSlotId, trimmed);
        }

        SlotRenameEditRow.IsVisible = false;
        SlotTitleDisplayRow.IsVisible = true;
        RenderAll();
    }

    private void OnResetSlotNameClick(object? sender, RoutedEventArgs e)
    {
        if (_currentResult is null)
            return;

        var autoName = LeitstelleNamer.GenerateLeitstelleName(_currentResult, WorkspaceStore.GetSlotNumber(_activeSlotId));
        WorkspaceStore.RenameSlot(_activeSlotId, autoName);
        RenderAll();
    }

    private void OnOrgFilterClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || !Enum.TryParse<FilterOrgId>(btn.Tag?.ToString(), ignoreCase: true, out var filter))
            return;

        _orgFilter = filter;
        RenderDashboard();
    }

    private void OnSearchTextChanged(object? sender, TextChangedEventArgs e)
    {
        _searchQuery = SearchBox.Text ?? string.Empty;
        if (!_isInImportMode && _currentResult is not null)
            RenderDashboard();
    }

    private void OnToggleSingleStationClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string id)
            return;

        var cur = _expandedStations.TryGetValue(id, out var v) && v;
        _expandedStations[id] = !cur;
        RenderStationsAccordion();
    }

    private void OnToggleAllStationsClick(object? sender, RoutedEventArgs e)
    {
        var rows = GetFilteredStationRows();
        var shouldOpen = !rows.All(r => _expandedStations.TryGetValue(r.Station.Id, out var o) && o);
        foreach (var row in rows)
        {
            _expandedStations[row.Station.Id] = shouldOpen;
        }
        RenderStationsAccordion();
    }

    // --- Overlays: Basisdaten ---

    private void OnOpenBaseDataClick(object? sender, RoutedEventArgs e)
    {
        if (_currentResult is null)
            return;

        EditMoneyBox.Text = _currentResult.Header.MoneyDisplay ??
                            (_currentResult.Header.MoneyEur.HasValue ? CalcMath.FormatCurrencyDE(_currentResult.Header.MoneyEur.Value) : string.Empty);
        EditCostsBox.Text = _currentResult.Header.DailyCostsDisplay ??
                            (_currentResult.Header.DailyCostsEur.HasValue ? CalcMath.FormatCurrencyDE(_currentResult.Header.DailyCostsEur.Value) : string.Empty);
        EditLevelBox.Text = _currentResult.Header.DispatchLevel?.ToString(CultureInfo.InvariantCulture) ?? string.Empty;

        UpdateBaseDataPreviews();
        BaseDataOverlay.IsVisible = true;
    }

    private void OnBaseDataPreviewChanged(object? sender, TextChangedEventArgs e) => UpdateBaseDataPreviews();

    private void UpdateBaseDataPreviews()
    {
        var m = FleetParser.ParseGermanMoneyValue(EditMoneyBox.Text);
        EditMoneyPreview.Text = m.HasValue ? $"Erkannt: {CalcMath.FormatCurrencyDE(m.Value)}" : "Kein Betrag erkannt";

        var c = FleetParser.ParseGermanMoneyValue(EditCostsBox.Text);
        EditCostsPreview.Text = c.HasValue ? $"Erkannt: {CalcMath.FormatCurrencyDE(c.Value)}" : "Kein Betrag erkannt";
    }

    private void OnSaveBaseDataClick(object? sender, RoutedEventArgs e)
    {
        if (_currentResult is null)
            return;

        var moneyVal = FleetParser.ParseGermanMoneyValue(EditMoneyBox.Text);
        var costsVal = FleetParser.ParseGermanMoneyValue(EditCostsBox.Text);
        int? lvl = int.TryParse((EditLevelBox.Text ?? string.Empty).Trim(), out var parsedLvl) && parsedLvl > 0
            ? parsedLvl
            : null;

        var nextHeader = new FleetHeaderInfo
        {
            MoneyDisplay = moneyVal.HasValue ? CalcMath.FormatCurrencyDE(moneyVal.Value) : NullIfEmpty(EditMoneyBox.Text),
            MoneyEur = moneyVal,
            DailyCostsDisplay = costsVal.HasValue ? CalcMath.FormatCurrencyDE(costsVal.Value) : NullIfEmpty(EditCostsBox.Text),
            DailyCostsEur = costsVal,
            DispatchLevel = lvl,
            DispatchLevelDisplay = lvl.HasValue ? $"Level {lvl.Value}" : null,
            ReportedStationCount = _currentResult.Stations.Count,
            ReportedTotalVehicles = _currentResult.Vehicles.Count
        };

        var rebuilt = FleetParser.BuildParsedFleetResult(nextHeader, _currentResult.Stations, _currentResult.Vehicles);
        BaseDataOverlay.IsVisible = false;
        PersistActiveFleet(rebuilt, noticeText: "Basisdaten aktualisiert.");
    }

    // --- Overlays: Wachen-Editor ---

    private void OnOpenAddStationClick(object? sender, RoutedEventArgs e) => OpenStationModal(null);

    private void OnEditStationClick(object? sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is ParsedStationItem st)
            OpenStationModal(st);
    }

    private void OpenStationModal(ParsedStationItem? station)
    {
        _editingStationId = station?.Id;
        StationModalTitle.Text = station is null ? "Neue Wache anlegen" : "Wache bearbeiten";
        StationModalError.IsVisible = false;

        _suppressComboEvents = true;
        try
        {
            EditStationNameBox.Text = station?.Name ?? string.Empty;
            EditStationLevelBox.Text = (station?.Level ?? 1).ToString(CultureInfo.InvariantCulture);

            var cat = station?.Category ?? StationCategories[0];
            EditStationCategoryCombo.SelectedItem = StationCategories.Contains(cat) ? cat : StationCategories[^1];

            var orgId = (station?.Org ?? StationOrgId.fw_rd).ToString();
            EditStationOrgCombo.SelectedItem = StationOrgOptions.FirstOrDefault(o => o.Id == orgId) ?? StationOrgOptions[0];
        }
        finally
        {
            _suppressComboEvents = false;
        }

        StationEditorOverlay.IsVisible = true;
    }

    private void OnStationCategorySelectionChanged(object? sender, SelectionChangedEventArgs e)
    {
        if (_suppressComboEvents || EditStationCategoryCombo.SelectedItem is not string cat)
            return;

        var (_, inferredOrg) = FleetParser.ClassifyStationName(cat);
        EditStationOrgCombo.SelectedItem = StationOrgOptions.FirstOrDefault(o => o.Id == inferredOrg.ToString()) ?? StationOrgOptions[0];
    }

    private void OnSaveStationClick(object? sender, RoutedEventArgs e)
    {
        if (_currentResult is null)
            return;

        var name = (EditStationNameBox.Text ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(name))
        {
            StationModalError.Text = "Bitte gib einen Wachennamen ein.";
            StationModalError.IsVisible = true;
            return;
        }

        var level = int.TryParse((EditStationLevelBox.Text ?? string.Empty).Trim(), out var lvl) && lvl > 0 ? lvl : 1;
        var category = EditStationCategoryCombo.SelectedItem as string ?? "Sonstige Wache";
        var orgStr = (EditStationOrgCombo.SelectedItem as OptionItem)?.Id ?? "sonstige";
        var org = Enum.TryParse<StationOrgId>(orgStr, true, out var parsedOrg) ? parsedOrg : StationOrgId.sonstige;

        var nextStations = _currentResult.Stations.Select(s => new ParsedStationItem
        {
            Id = s.Id,
            Name = s.Name,
            Level = s.Level,
            Category = s.Category,
            Org = s.Org
        }).ToList();

        if (!string.IsNullOrEmpty(_editingStationId))
        {
            var existing = nextStations.FirstOrDefault(s => s.Id == _editingStationId);
            if (existing is not null)
            {
                existing.Name = name;
                existing.Level = level;
                existing.Category = category;
                existing.Org = org;
            }
        }
        else
        {
            var newId = $"st-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
            nextStations.Add(new ParsedStationItem
            {
                Id = newId,
                Name = name,
                Level = level,
                Category = category,
                Org = org
            });
            _expandedStations[newId] = true;
        }

        var rebuilt = FleetParser.BuildParsedFleetResult(_currentResult.Header, nextStations, _currentResult.Vehicles);
        StationEditorOverlay.IsVisible = false;
        PersistActiveFleet(rebuilt, noticeText: string.IsNullOrEmpty(_editingStationId) ? $"Wache „{name}“ angelegt." : $"Wache „{name}“ gespeichert.");
    }

    // --- Overlays: Fahrzeug-Editor ---

    private void OnOpenAddVehicleClick(object? sender, RoutedEventArgs e) => OpenVehicleModal(null, null);

    private void OnAddVehicleToStationClick(object? sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string stationId)
            OpenVehicleModal(null, stationId);
    }

    private void OnEditVehicleClick(object? sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is ParsedVehicleItem veh)
            OpenVehicleModal(veh, veh.StationId);
    }

    private void OpenVehicleModal(ParsedVehicleItem? vehicle, string? defaultStationId)
    {
        if (_currentResult is null)
            return;

        _editingVehicleId = vehicle?.Id;
        VehicleModalTitle.Text = vehicle is null ? "Neues Fahrzeug anlegen" : "Fahrzeug bearbeiten";
        VehicleModalError.IsVisible = false;

        var stationOpts = new List<OptionItem> { new(string.Empty, "Nicht zugeordnet") };
        stationOpts.AddRange(_currentResult.Stations.Select(s => new OptionItem(s.Id, s.Name)));
        EditVehicleStationCombo.ItemsSource = stationOpts;

        _suppressComboEvents = true;
        try
        {
            EditVehicleCallsignBox.Text = vehicle?.Callsign ?? string.Empty;

            var typeCode = vehicle?.TypeCode ?? "HLF 20";
            var isPreset = VehicleTypePresets.Contains(typeCode) && typeCode != "Eigener Typ...";
            EditVehicleTypeCombo.SelectedItem = isPreset ? typeCode : "Eigener Typ...";
            CustomVehicleTypePanel.IsVisible = !isPreset;
            EditVehicleCustomTypeBox.Text = isPreset ? string.Empty : typeCode;

            var orgStr = (vehicle?.Org ?? VehicleOrgId.fw).ToString();
            EditVehicleOrgCombo.SelectedItem = VehicleOrgOptions.FirstOrDefault(o => o.Id == orgStr) ?? VehicleOrgOptions[0];

            var stId = vehicle?.StationId ?? defaultStationId ?? string.Empty;
            EditVehicleStationCombo.SelectedItem = stationOpts.FirstOrDefault(o => o.Id == stId) ?? stationOpts[0];

            var status = vehicle?.Status ?? "2";
            EditVehicleStatusCombo.SelectedItem = FmsStatusOptions.FirstOrDefault(o => o.Id == status) ?? FmsStatusOptions[0];

            _editingVehicleModules = vehicle is not null ? new List<string>(vehicle.Modules) : new List<string>();
            EditVehicleCustomModuleBox.Text = string.Empty;
            RenderVehicleModuleChips();
        }
        finally
        {
            _suppressComboEvents = false;
        }

        VehicleEditorOverlay.IsVisible = true;
    }

    private void OnVehicleTypeSelectionChanged(object? sender, SelectionChangedEventArgs e)
    {
        if (_suppressComboEvents || EditVehicleTypeCombo.SelectedItem is not string selected)
            return;

        var isCustom = selected == "Eigener Typ..." || selected == CustomTypeSentinel;
        CustomVehicleTypePanel.IsVisible = isCustom;

        if (!isCustom)
        {
            var (_, org, _) = FleetParser.ClassifyVehicleCallsign(selected);
            EditVehicleOrgCombo.SelectedItem = VehicleOrgOptions.FirstOrDefault(o => o.Id == org.ToString()) ?? VehicleOrgOptions[0];
        }
    }

    private void RenderVehicleModuleChips()
    {
        VehicleModuleSuggestionsWrap.Children.Clear();
        var allChips = ModuleSuggestions.Union(_editingVehicleModules, StringComparer.OrdinalIgnoreCase).ToList();

        foreach (var mod in allChips)
        {
            var active = _editingVehicleModules.Contains(mod, StringComparer.OrdinalIgnoreCase);
            var chip = new Button
            {
                Tag = mod,
                Content = active ? $"✓ {mod}" : mod
            };
            chip.Classes.Add("bestand-chip");
            if (active)
                chip.Classes.Add("active");
            chip.Click += OnToggleVehicleModuleChipClick;
            VehicleModuleSuggestionsWrap.Children.Add(chip);
        }
    }

    private void OnToggleVehicleModuleChipClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string mod)
            return;

        var existing = _editingVehicleModules.FirstOrDefault(m => string.Equals(m, mod, StringComparison.OrdinalIgnoreCase));
        if (existing is not null)
            _editingVehicleModules.Remove(existing);
        else
            _editingVehicleModules.Add(mod);

        RenderVehicleModuleChips();
    }

    private void OnCustomModuleKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
            AddCustomModule();
    }

    private void OnAddCustomModuleClick(object? sender, RoutedEventArgs e) => AddCustomModule();

    private void AddCustomModule()
    {
        var mod = (EditVehicleCustomModuleBox.Text ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(mod))
            return;

        if (!_editingVehicleModules.Contains(mod, StringComparer.OrdinalIgnoreCase))
        {
            _editingVehicleModules.Add(mod);
        }

        EditVehicleCustomModuleBox.Text = string.Empty;
        RenderVehicleModuleChips();
    }

    private void OnSaveVehicleClick(object? sender, RoutedEventArgs e)
    {
        if (_currentResult is null)
            return;

        var callsign = (EditVehicleCallsignBox.Text ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(callsign))
        {
            VehicleModalError.Text = "Bitte gib einen Funkrufnamen ein.";
            VehicleModalError.IsVisible = true;
            return;
        }

        var selectedType = EditVehicleTypeCombo.SelectedItem as string ?? "HLF 20";
        var isCustom = selectedType == "Eigener Typ...";
        var finalType = isCustom ? (EditVehicleCustomTypeBox.Text ?? string.Empty).Trim() : selectedType;
        if (string.IsNullOrEmpty(finalType))
        {
            VehicleModalError.Text = "Bitte gib einen Fahrzeugtyp ein.";
            VehicleModalError.IsVisible = true;
            return;
        }

        var orgStr = (EditVehicleOrgCombo.SelectedItem as OptionItem)?.Id ?? "fw";
        var org = Enum.TryParse<VehicleOrgId>(orgStr, true, out var parsedOrg) ? parsedOrg : VehicleOrgId.fw;
        var status = (EditVehicleStatusCombo.SelectedItem as OptionItem)?.Id ?? "2";
        var stationOpt = EditVehicleStationCombo.SelectedItem as OptionItem;
        var stationId = string.IsNullOrEmpty(stationOpt?.Id) ? null : stationOpt.Id;
        var stationName = stationId is null ? "Nicht zugeordnet" : stationOpt!.Label;

        var nextVehicles = _currentResult.Vehicles.Select(v => new ParsedVehicleItem
        {
            Id = v.Id,
            Callsign = v.Callsign,
            Status = v.Status,
            TypeCode = v.TypeCode,
            Org = v.Org,
            StationId = v.StationId,
            StationName = v.StationName,
            IsCustomNamed = v.IsCustomNamed,
            Modules = new List<string>(v.Modules)
        }).ToList();

        if (!string.IsNullOrEmpty(_editingVehicleId))
        {
            var existing = nextVehicles.FirstOrDefault(v => v.Id == _editingVehicleId);
            if (existing is not null)
            {
                existing.Callsign = callsign;
                existing.TypeCode = finalType;
                existing.Org = org;
                existing.Status = status;
                existing.StationId = stationId;
                existing.StationName = stationName;
                existing.IsCustomNamed = isCustom;
                existing.Modules = new List<string>(_editingVehicleModules);
            }
        }
        else
        {
            nextVehicles.Add(new ParsedVehicleItem
            {
                Id = $"veh-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                Callsign = callsign,
                TypeCode = finalType,
                Org = org,
                Status = status,
                StationId = stationId,
                StationName = stationName,
                IsCustomNamed = isCustom,
                Modules = new List<string>(_editingVehicleModules)
            });
        }

        if (!string.IsNullOrEmpty(stationId))
        {
            _expandedStations[stationId] = true;
        }

        var rebuilt = FleetParser.BuildParsedFleetResult(_currentResult.Header, _currentResult.Stations, nextVehicles);
        VehicleEditorOverlay.IsVisible = false;
        PersistActiveFleet(rebuilt, noticeText: string.IsNullOrEmpty(_editingVehicleId) ? $"Fahrzeug „{callsign}“ angelegt." : $"Fahrzeug „{callsign}“ gespeichert.");
    }

    // --- Löschen & Bestätigungen ---

    private void OnRequestDeleteStationClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not ParsedStationItem station)
            return;

        OpenConfirm(
            "Wache löschen?",
            $"Möchtest du „{station.Name}“ inklusive {station.VehicleCount} zugeordneter Fahrzeuge wirklich löschen?",
            "Wache löschen",
            () =>
            {
                if (_currentResult is null) return;
                var nextStations = _currentResult.Stations.Where(s => s.Id != station.Id).ToList();
                var nextVehicles = _currentResult.Vehicles.Where(v => v.StationId != station.Id).ToList();
                var rebuilt = FleetParser.BuildParsedFleetResult(_currentResult.Header, nextStations, nextVehicles);
                PersistActiveFleet(rebuilt, noticeText: $"Wache „{station.Name}“ gelöscht.");
            });
    }

    private void OnRequestDeleteVehicleClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not ParsedVehicleItem veh)
            return;

        OpenConfirm(
            "Fahrzeug löschen?",
            $"Möchtest du das Fahrzeug „{veh.Callsign}“ ({veh.TypeCode}) wirklich entfernen?",
            "Fahrzeug löschen",
            () =>
            {
                if (_currentResult is null) return;
                var nextVehicles = _currentResult.Vehicles.Where(v => v.Id != veh.Id).ToList();
                var rebuilt = FleetParser.BuildParsedFleetResult(_currentResult.Header, _currentResult.Stations, nextVehicles);
                PersistActiveFleet(rebuilt, noticeText: $"Fahrzeug „{veh.Callsign}“ gelöscht.");
            });
    }

    private void OnRequestClearSlotClick(object? sender, RoutedEventArgs e)
    {
        var slotNum = WorkspaceStore.GetSlotNumber(_activeSlotId);
        OpenConfirm(
            $"Slot {slotNum} vollständig leeren?",
            "Alle gespeicherten Wachen, Fahrzeuge und Importdaten in diesem Slot werden unwiderruflich entfernt.",
            "Slot leeren",
            () =>
            {
                WorkspaceStore.ClearSlot(_activeSlotId);
                LoadActiveSlotFromStore();
                ShowNotice($"Slot {slotNum} wurde geleert.", isError: false);
            });
    }

    private void OpenConfirm(string title, string message, string actionLabel, Action onConfirm)
    {
        ConfirmTitleText.Text = title;
        ConfirmMessageText.Text = message;
        ConfirmActionButton.Content = actionLabel;
        _pendingConfirmAction = onConfirm;
        ConfirmOverlay.IsVisible = true;
    }

    private void OnConfirmActionClick(object? sender, RoutedEventArgs e)
    {
        ConfirmOverlay.IsVisible = false;
        var action = _pendingConfirmAction;
        _pendingConfirmAction = null;
        action?.Invoke();
    }

    private void OnCloseOverlaysClick(object? sender, RoutedEventArgs e)
    {
        BaseDataOverlay.IsVisible = false;
        StationEditorOverlay.IsVisible = false;
        VehicleEditorOverlay.IsVisible = false;
        ConfirmOverlay.IsVisible = false;
        _pendingConfirmAction = null;
    }

    // --- Backup Export / Import (JSON) ---

    private async void OnExportWorkspaceClick(object? sender, RoutedEventArgs e)
    {
        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.StorageProvider is null)
            return;

        var file = await topLevel.StorageProvider.SaveFilePickerAsync(new FilePickerSaveOptions
        {
            Title = "CADKit Workspace-Backup exportieren",
            SuggestedFileName = $"cadkit-workspace-{DateTime.Now:yyyy-MM-dd}.json",
            DefaultExtension = "json",
            FileTypeChoices = new[]
            {
                new FilePickerFileType("JSON-Backup") { Patterns = new[] { "*.json" } }
            }
        });

        if (file is null)
            return;

        var json = WorkspaceStore.ExportWorkspaceJson();
        await using var stream = await file.OpenWriteAsync();
        await using var writer = new StreamWriter(stream, new UTF8Encoding(false));
        await writer.WriteAsync(json);
        ShowNotice("Workspace-Backup erfolgreich exportiert.", isError: false);
    }

    private async void OnImportWorkspaceClick(object? sender, RoutedEventArgs e)
    {
        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.StorageProvider is null)
            return;

        var files = await topLevel.StorageProvider.OpenFilePickerAsync(new FilePickerOpenOptions
        {
            Title = "CADKit Workspace-Backup importieren",
            AllowMultiple = false,
            FileTypeFilter = new[]
            {
                new FilePickerFileType("JSON-Backup") { Patterns = new[] { "*.json" } }
            }
        });

        if (files.Count == 0)
            return;

        await using var stream = await files[0].OpenReadAsync();
        using var reader = new StreamReader(stream, Encoding.UTF8);
        var json = await reader.ReadToEndAsync();

        if (WorkspaceStore.TryImportWorkspaceJson(json, out var error))
        {
            LoadActiveSlotFromStore();
            ShowNotice("Workspace-Backup erfolgreich geladen.", isError: false);
        }
        else
        {
            ShowNotice(error ?? "Backup konnte nicht gelesen werden.", isError: true);
        }
    }

    private static string? NullIfEmpty(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}