using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Media;
using Avalonia.Styling;
using Avalonia.Threading;
using Avalonia.VisualTree;
using CADKit.Desktop.Services;

namespace CADKit.Desktop.Views;

public partial class MainWindow : Window
{
    private const int PageFadeHalfMs = 217; // 217 ms Fade-out + 218 ms Fade-in = 435 ms gesamt

    private static readonly Geometry MaximizeGeometry =
        Geometry.Parse("M4,4H20V20H4V4M6,6V18H18V6H6Z");

    private static readonly Geometry RestoreGeometry =
        Geometry.Parse("M4,8H8V4H20V16H16V20H4V8M16,8V14H18V6H10V8H16M6,12V18H14V12H6Z");

    private static readonly Geometry SunGeometry =
        Geometry.Parse("M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.77C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z");

    private static readonly Geometry MoonGeometry =
        Geometry.Parse("M12,3A9,9 0 1,0 21,12C21,11.54 20.96,11.08 20.9,10.64A7,7 0 0,1 13.36,3.1C12.92,3.04 12.46,3 12,3Z");

    private bool _isLightTheme;
    private bool _isSidebarCollapsed;
    private string _currentModuleKey = "overview";
    private CancellationTokenSource? _navigationCts;
    private CancellationTokenSource? _serverCheckCts;
    private RescueOperatorWindow? _rescueOperatorWindow;

    private readonly DispatcherTimer _serverCheckTimer;
    private bool _isServerChecking = true;
    private bool _isServerReachable;
    private string _serverStatusDetail = "Prüfe Verbindung zu game.rescue-operator.com...";

    public MainWindow()
    {
        InitializeComponent();
        ApplyModuleContent("overview");
        UpdateNavSelection("overview");
        UpdateRescueOperatorButton();

        _serverCheckTimer = new DispatcherTimer
        {
            Interval = TimeSpan.FromSeconds(30)
        };
        _serverCheckTimer.Tick += async (_, _) => await RefreshServerAvailabilityAsync();
        _serverCheckTimer.Start();

        _ = RefreshServerAvailabilityAsync();
    }

    protected override void OnClosed(EventArgs e)
    {
        _serverCheckTimer.Stop();
        _serverCheckCts?.Cancel();
        _serverCheckCts?.Dispose();
        _navigationCts?.Cancel();
        _navigationCts?.Dispose();
        base.OnClosed(e);
    }

    protected override void OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)
    {
        base.OnPropertyChanged(change);

        if (change.Property == WindowStateProperty)
        {
            UpdateMaximizeState();
        }
    }

    private async Task RefreshServerAvailabilityAsync()
    {
        _serverCheckCts?.Cancel();
        _serverCheckCts?.Dispose();
        _serverCheckCts = new CancellationTokenSource();

        _isServerChecking = true;
        UpdateRescueOperatorButton();

        try
        {
            var (isReachable, detail) = await GisOnlineService.CheckRescueOperatorAvailabilityAsync(_serverCheckCts.Token);
            _isServerReachable = isReachable;
            _serverStatusDetail = detail;
        }
        catch (OperationCanceledException)
        {
            return;
        }
        finally
        {
            _isServerChecking = false;
            UpdateRescueOperatorButton();
        }
    }

    private async void OnRecheckServerClick(object? sender, RoutedEventArgs e)
    {
        await RefreshServerAvailabilityAsync();
    }

    private void OnTitleBarPointerPressed(object? sender, PointerPressedEventArgs e)
    {
        if (!e.GetCurrentPoint(this).Properties.IsLeftButtonPressed)
            return;

        if (e.Source is Button || (e.Source is Visual v && v.FindAncestorOfType<Button>() is not null))
            return;

        if (e.ClickCount == 2)
        {
            ToggleMaximize();
        }
        else
        {
            BeginMoveDrag(e);
        }
    }

    private void OnLaunchRescueOperatorClick(object? sender, RoutedEventArgs e)
    {
        if (_rescueOperatorWindow is not null)
        {
            if (_rescueOperatorWindow.WindowState == WindowState.Minimized)
            {
                _rescueOperatorWindow.WindowState = WindowState.Normal;
            }

            _rescueOperatorWindow.Activate();
            return;
        }

        if (!_isServerReachable)
            return;

        _rescueOperatorWindow = new RescueOperatorWindow();
        _rescueOperatorWindow.Closed += OnRescueOperatorClosed;
        _rescueOperatorWindow.Show();
        UpdateRescueOperatorButton();
    }

    private void OnRescueOperatorClosed(object? sender, EventArgs e)
    {
        if (_rescueOperatorWindow is not null)
        {
            _rescueOperatorWindow.Closed -= OnRescueOperatorClosed;
            _rescueOperatorWindow = null;
        }

        UpdateRescueOperatorButton();
    }

    private void UpdateRescueOperatorButton()
    {
        var isRunning = _rescueOperatorWindow is not null;

        if (isRunning)
        {
            RescueOperatorButton.IsEnabled = true;
            RescueOperatorButton.Classes.Set("running", true);
            RescueOperatorPlayIcon.IsVisible = false;
            RescueOperatorLockIcon.IsVisible = false;
            RescueOperatorRunningDot.IsVisible = true;
            RescueOperatorButtonText.Text = "Rescue Operator läuft";
            RecheckServerButton.IsVisible = false;
            RescueOperatorStatusHint.IsVisible = false;
            ToolTip.SetTip(RescueOperatorButton, "Rescue Operator läuft – klicken zum Fokussieren");
            return;
        }

        RescueOperatorButton.Classes.Set("running", false);
        RescueOperatorRunningDot.IsVisible = false;

        if (_isServerReachable)
        {
            RescueOperatorButton.IsEnabled = true;
            RescueOperatorPlayIcon.IsVisible = true;
            RescueOperatorLockIcon.IsVisible = false;
            RescueOperatorButtonText.Text = "Rescue Operator starten";
            RecheckServerButton.IsVisible = false;
            RescueOperatorStatusHint.IsVisible = false;
            ToolTip.SetTip(RescueOperatorButton, "Rescue Operator in eigenem App-Fenster öffnen");
            return;
        }

        RescueOperatorButton.IsEnabled = false;
        RescueOperatorPlayIcon.IsVisible = false;
        RescueOperatorLockIcon.IsVisible = true;
        RescueOperatorButtonText.Text = _isServerChecking ? "Prüfe Server..." : "Server offline";
        RecheckServerButton.IsVisible = !_isServerChecking;
        RescueOperatorStatusHint.Text = _serverStatusDetail;
        RescueOperatorStatusHint.IsVisible = !_isServerChecking;
        ToolTip.SetTip(RescueOperatorButton, _serverStatusDetail);
    }

    private void OnSidebarToggleClick(object? sender, RoutedEventArgs e)
    {
        _isSidebarCollapsed = !_isSidebarCollapsed;
        SidebarBorder.Classes.Set("collapsed", _isSidebarCollapsed);
    }

    private void OnThemeClick(object? sender, RoutedEventArgs e)
    {
        if (Application.Current is null)
            return;

        _isLightTheme = !_isLightTheme;
        Application.Current.RequestedThemeVariant = _isLightTheme
            ? ThemeVariant.Light
            : ThemeVariant.Dark;

        ThemeIcon.Data = _isLightTheme ? MoonGeometry : SunGeometry;
        ToolTip.SetTip(ThemeButton, _isLightTheme ? "Zu Dark Mode wechseln" : "Zu Light Mode wechseln");
    }

    private void OnMinimizeClick(object? sender, RoutedEventArgs e)
    {
        WindowState = WindowState.Minimized;
    }

    private void OnMaximizeClick(object? sender, RoutedEventArgs e)
    {
        ToggleMaximize();
    }

    private void OnCloseClick(object? sender, RoutedEventArgs e)
    {
        Close();
    }

    private void ToggleMaximize()
    {
        WindowState = WindowState == WindowState.Maximized
            ? WindowState.Normal
            : WindowState.Maximized;
    }

    private void UpdateMaximizeState()
    {
        if (RootBorder is null || MaximizeIcon is null || MaximizeButton is null)
            return;

        var isMaximized = WindowState == WindowState.Maximized;
        MaximizeIcon.Data = isMaximized ? RestoreGeometry : MaximizeGeometry;
        ToolTip.SetTip(MaximizeButton, isMaximized ? "Wiederherstellen" : "Maximieren");
        RootBorder.BorderThickness = isMaximized ? new Thickness(0) : new Thickness(1);
        RootBorder.CornerRadius = isMaximized ? new CornerRadius(0) : new CornerRadius(10);
        RootBorder.Padding = isMaximized ? OffScreenMargin : new Thickness(0);
    }

    private async void OnNavClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button clicked)
            return;

        await NavigateToModuleAsync(clicked.Tag?.ToString() ?? "overview");
    }

    private async void OnQuickJumpClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button clicked)
            return;

        await NavigateToModuleAsync(clicked.Tag?.ToString() ?? "overview");
    }

    private async Task NavigateToModuleAsync(string key)
    {
        if (string.Equals(_currentModuleKey, key, StringComparison.OrdinalIgnoreCase))
            return;

        _navigationCts?.Cancel();
        _navigationCts?.Dispose();
        _navigationCts = new CancellationTokenSource();
        var token = _navigationCts.Token;

        _currentModuleKey = key;
        UpdateNavSelection(key);

        try
        {
            PageContainer.Classes.Add("fade-out");
            await Task.Delay(PageFadeHalfMs, token);

            ApplyModuleContent(key);
            PageContainer.Classes.Remove("fade-out");
        }
        catch (TaskCanceledException)
        {
            // Neuer Seitenwechsel gestartet – vorherigen Übergang sauber abbrechen
        }
    }

    private void UpdateNavSelection(string key)
    {
        foreach (var btn in NavStack.Children.OfType<Button>().Where(b => b.Classes.Contains("nav-btn")))
        {
            btn.Classes.Set("active", string.Equals(btn.Tag?.ToString(), key, StringComparison.OrdinalIgnoreCase));
        }
    }

    private void ApplyModuleContent(string key)
    {
        if (string.Equals(key, "overview", StringComparison.OrdinalIgnoreCase))
        {
            OverviewView.IsVisible = true;
            GisMapModuleView.IsVisible = false;
            ModuleView.IsVisible = false;
            return;
        }

        if (string.Equals(key, "map", StringComparison.OrdinalIgnoreCase))
        {
            OverviewView.IsVisible = false;
            ModuleView.IsVisible = false;
            GisMapModuleView.IsVisible = true;
            GisMapModuleView.OnModuleActivated();
            return;
        }

        var (badge, title, description, status) = key switch
        {
            "bestand" => (
                "PLANUNG · FUHRPARK",
                "Bestandsplaner",
                "Übersicht und Strukturierung aller Wachen, Fahrzeuge und Importdaten.",
                "Nächster Schritt für dieses Modul: Lokaler Import, Parser und tabellarische Fahrzeugverwaltung."),
            "wachplaner" => (
                "PLANUNG · WACHEN",
                "Wachplaner",
                "Stellplatz-, Ausbau- und Standortplanung für Feuerwehr, Rettungsdienst und Polizei.",
                "Nächster Schritt für dieses Modul: Native Wach- und Stellplatz-Konfiguration mit lokalem Speicher."),
            "calc" => (
                "RECHNER · DIN 5008",
                "Minitools & Rechner",
                "Alle CADKit-Rechenwerkzeuge offline mit tabellarischen Monospace-Werten.",
                "Nächster Schritt für dieses Modul: 1:1-Port aller Rechner-Tabs mit nativen Eingabefeldern und Slidern."),
            "notruf" => (
                "EINSATZ · LEITSTELLE",
                "Notrufabfrage",
                "Strukturierte Abfrage-Maske für schnelle Einsatzaufnahme auf dem Zweitmonitor.",
                "Nächster Schritt für dieses Modul: Native Abfrage-Workflows mit Tastatur-Shortcuts."),
            "wiki" => (
                "REFERENZ · WISSEN",
                "Wiki & Dokumentation",
                "Lokales Nachschlagewerk für Fahrzeuge, Wachen und Module ohne Browser.",
                "Nächster Schritt für dieses Modul: Direktes Einlesen deiner Markdown-Dateien (Fahrzeuge.md, Wachen.md, Module.md, Docs.md)."),
            _ => (
                "MODUL",
                "CADKit",
                "Workspace",
                "Bereit.")
        };

        ModuleBadgeText.Text = badge;
        ModuleHeadingText.Text = title;
        ModuleDescriptionText.Text = description;
        ModuleStatusText.Text = status;

        OverviewView.IsVisible = false;
        GisMapModuleView.IsVisible = false;
        ModuleView.IsVisible = true;
    }
}