using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Input.Platform;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Threading;
using CADKit.Desktop.Models;

namespace CADKit.Desktop.Views.Modules;

public partial class NotrufView : UserControl
{
    private const double HoldDurationMs = 750.0;

    private static readonly Geometry CheckmarkGeometry =
        Geometry.Parse("M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z");

    private static readonly Geometry CopyGeometry =
        Geometry.Parse("M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z");

    private string _activeScenarioId = "general";
    private readonly Dictionary<string, bool> _checkedItems = new();
    private string? _copiedPhraseId;

    private readonly DispatcherTimer _holdTimer;
    private DateTime _holdStartUtc;
    private bool _isHoldingReset;

    public NotrufView()
    {
        InitializeComponent();

        _holdTimer = new DispatcherTimer
        {
            Interval = TimeSpan.FromMilliseconds(16)
        };
        _holdTimer.Tick += OnHoldTimerTick;

        ActualThemeVariantChanged += (_, _) => RenderActiveScenario();

        BuildScenarioTabs();
        RenderActiveScenario();
        UpdateResetAndNoteIndicators();
    }

    private NotrufScenario ActiveScenario =>
        NotrufCatalog.Scenarios.FirstOrDefault(s => s.Id == _activeScenarioId) ?? NotrufCatalog.Scenarios[0];

    private void BuildScenarioTabs()
    {
        ScenarioTabsGrid.Children.Clear();
        for (var i = 0; i < NotrufCatalog.Scenarios.Count; i++)
        {
            var scenario = NotrufCatalog.Scenarios[i];
            var icon = new PathIcon
            {
                Width = 13,
                Height = 13,
                Data = Geometry.Parse(scenario.IconData),
                Foreground = SolidColorBrush.Parse(scenario.AccentHex)
            };

            var label = new TextBlock
            {
                Text = scenario.Label,
                VerticalAlignment = VerticalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis
            };

            var content = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                Spacing = 7,
                HorizontalAlignment = HorizontalAlignment.Center
            };
            content.Children.Add(icon);
            content.Children.Add(label);

            var btn = new Button
            {
                Tag = scenario.Id,
                Content = content,
                Margin = new Thickness(i == 0 ? 0 : 2, 0, i == NotrufCatalog.Scenarios.Count - 1 ? 0 : 2, 0)
            };
            btn.Classes.Add("notruf-scenario-btn");
            btn.Click += OnScenarioTabClick;
            ScenarioTabsGrid.Children.Add(btn);
        }
    }

    private void RenderActiveScenario()
    {
        var scenario = ActiveScenario;

        foreach (var btn in ScenarioTabsGrid.Children.OfType<Button>())
        {
            btn.Classes.Set("active", btn.Tag?.ToString() == scenario.Id);
        }

        PhrasesHeaderIcon.Foreground = SolidColorBrush.Parse(scenario.AccentHex);
        PhrasesHeaderText.Text = $"GESPRÄCHS- & CHAT-BAUSTEINE ({scenario.Label.ToUpperInvariant()})";
        ScenarioIntroText.Text = scenario.Intro;
        RedFlagsHeaderText.Text = $"RED FLAGS ({scenario.ShortLabel.ToUpperInvariant()})";

        RenderPhrases(scenario);
        RenderRedFlags(scenario);
        RenderChecklist(scenario);
    }

    private void RenderPhrases(NotrufScenario scenario)
    {
        PhrasesListStack.Children.Clear();

        foreach (var phrase in scenario.Phrases)
        {
            var isCopied = _copiedPhraseId == phrase.Id;

            var card = new Border
            {
                Background = GetDynamicBrush("KcSurfaceTile"),
                BorderBrush = GetDynamicBrush("KcBorderPanel"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(12),
                Padding = new Thickness(14, 12)
            };

            var grid = new Grid
            {
                ColumnDefinitions = new ColumnDefinitions("*,12,Auto")
            };

            var textStack = new StackPanel { Spacing = 6 };

            var tagBadge = new Border
            {
                HorizontalAlignment = HorizontalAlignment.Left,
                Background = GetDynamicBrush("KcSurfaceSegmented"),
                BorderBrush = GetDynamicBrush("KcBorderSubtle"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(6),
                Padding = new Thickness(7, 2),
                Child = new TextBlock
                {
                    Text = phrase.Tag.ToUpperInvariant(),
                    FontSize = 10,
                    FontWeight = FontWeight.SemiBold,
                    LetterSpacing = 0.6,
                    Foreground = GetDynamicBrush("KcTextMuted")
                }
            };

            var phraseText = new TextBlock
            {
                Text = $"„{phrase.Text}“",
                FontSize = 13,
                LineHeight = 19,
                TextWrapping = TextWrapping.Wrap
            };
            phraseText.Classes.Add("kc-primary");

            textStack.Children.Add(tagBadge);
            textStack.Children.Add(phraseText);
            Grid.SetColumn(textStack, 0);

            var btnContent = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                Spacing = 6
            };
            btnContent.Children.Add(new PathIcon
            {
                Width = 12,
                Height = 12,
                Data = isCopied ? CheckmarkGeometry : CopyGeometry
            });
            btnContent.Children.Add(new TextBlock
            {
                Text = isCopied ? "Kopiert" : "Kopieren",
                VerticalAlignment = VerticalAlignment.Center
            });

            var copyBtn = new Button
            {
                Tag = phrase,
                Content = btnContent,
                VerticalAlignment = VerticalAlignment.Center
            };
            copyBtn.Classes.Add("notruf-copy-btn");
            if (isCopied)
                copyBtn.Classes.Add("copied");
            copyBtn.Click += OnCopyPhraseClick;
            Grid.SetColumn(copyBtn, 2);

            grid.Children.Add(textStack);
            grid.Children.Add(copyBtn);
            card.Child = grid;

            PhrasesListStack.Children.Add(card);
        }
    }

    private void RenderRedFlags(NotrufScenario scenario)
    {
        RedFlagsListStack.Children.Clear();

        foreach (var flag in scenario.RedFlags)
        {
            var box = new Border
            {
                Background = GetDynamicBrush("KcSurfaceGlassStrong"),
                BorderBrush = GetDynamicBrush("KcStatusDangerBorder"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(11),
                Padding = new Thickness(12, 10)
            };

            var stack = new StackPanel { Spacing = 4 };
            var triggerBlock = new TextBlock
            {
                Text = flag.Trigger,
                FontSize = 12.5,
                FontWeight = FontWeight.SemiBold,
                TextWrapping = TextWrapping.Wrap
            };
            triggerBlock.Classes.Add("kc-primary");

            var actionBlock = new TextBlock
            {
                Text = flag.Action,
                FontSize = 12,
                LineHeight = 17,
                TextWrapping = TextWrapping.Wrap
            };
            actionBlock.Classes.Add("kc-secondary");

            stack.Children.Add(triggerBlock);
            stack.Children.Add(actionBlock);
            box.Child = stack;

            RedFlagsListStack.Children.Add(box);
        }
    }

    private void RenderChecklist(NotrufScenario scenario)
    {
        var completed = scenario.Checklist.Count(c => _checkedItems.TryGetValue(c.Id, out var v) && v);
        ChecklistCounterText.Text = $"{completed} / {scenario.Checklist.Count}";

        ChecklistStack.Children.Clear();
        foreach (var item in scenario.Checklist)
        {
            var isChecked = _checkedItems.TryGetValue(item.Id, out var val) && val;

            var rowGrid = new Grid
            {
                ColumnDefinitions = new ColumnDefinitions("Auto,10,*")
            };

            var checkBoxVisual = new Border
            {
                Width = 18,
                Height = 18,
                CornerRadius = new CornerRadius(5),
                BorderThickness = new Thickness(1.4),
                VerticalAlignment = VerticalAlignment.Top,
                Margin = new Thickness(0, 1, 0, 0),
                Background = isChecked ? GetDynamicBrush("KcStatusOk") : Brushes.Transparent,
                BorderBrush = isChecked ? GetDynamicBrush("KcStatusOk") : GetDynamicBrush("KcBorderStrong"),
                Child = isChecked
                    ? new PathIcon
                    {
                        Width = 11,
                        Height = 11,
                        Foreground = Brushes.White,
                        Data = CheckmarkGeometry
                    }
                    : null
            };
            Grid.SetColumn(checkBoxVisual, 0);

            var labelBlock = new TextBlock
            {
                Text = item.Label,
                FontSize = 12.5,
                LineHeight = 17.5,
                TextWrapping = TextWrapping.Wrap,
                Opacity = isChecked ? 0.78 : 1.0,
                TextDecorations = isChecked ? TextDecorations.Strikethrough : null
            };
            labelBlock.Classes.Add(isChecked ? "kc-secondary" : "kc-primary");
            Grid.SetColumn(labelBlock, 2);

            rowGrid.Children.Add(checkBoxVisual);
            rowGrid.Children.Add(labelBlock);

            var itemBtn = new Button
            {
                Tag = item.Id,
                Content = rowGrid
            };
            itemBtn.Classes.Add("notruf-check-item");
            if (isChecked)
                itemBtn.Classes.Add("checked");
            itemBtn.Click += OnChecklistItemClick;

            ChecklistStack.Children.Add(itemBtn);
        }
    }

    private void UpdateResetAndNoteIndicators()
    {
        var hasNotes =
            !string.IsNullOrWhiteSpace(NoteLocationBox.Text) ||
            !string.IsNullOrWhiteSpace(NoteReportBox.Text) ||
            !string.IsNullOrWhiteSpace(NoteKeywordBox.Text);

        var totalChecked = _checkedItems.Values.Count(v => v);

        NoteActiveBadge.IsVisible = hasNotes;
        CopyNoteButton.IsVisible = hasNotes;
        ResetBadge.IsVisible = hasNotes || totalChecked > 0;
    }

    private IBrush GetDynamicBrush(string key)
    {
        if (Application.Current?.TryFindResource(key, ActualThemeVariant, out var res) == true &&
            res is IBrush brush)
        {
            return brush;
        }
        return Brushes.Transparent;
    }

    // --- Event-Handler ---

    private void OnScenarioTabClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string id)
            return;

        _activeScenarioId = id;
        RenderActiveScenario();
    }

    private void OnViewKeyDown(object? sender, KeyEventArgs e)
    {
        if (!e.KeyModifiers.HasFlag(KeyModifiers.Alt))
            return;

        var idx = e.Key switch
        {
            Key.D1 or Key.NumPad1 => 0,
            Key.D2 or Key.NumPad2 => 1,
            Key.D3 or Key.NumPad3 => 2,
            Key.D4 or Key.NumPad4 => 3,
            Key.D5 or Key.NumPad5 => 4,
            _ => -1
        };

        if (idx >= 0 && idx < NotrufCatalog.Scenarios.Count)
        {
            _activeScenarioId = NotrufCatalog.Scenarios[idx].Id;
            RenderActiveScenario();
            e.Handled = true;
        }
    }

    private void OnChecklistItemClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not string id)
            return;

        var current = _checkedItems.TryGetValue(id, out var v) && v;
        _checkedItems[id] = !current;
        RenderChecklist(ActiveScenario);
        UpdateResetAndNoteIndicators();
    }

    private async void OnCopyPhraseClick(object? sender, RoutedEventArgs e)
    {
        if (sender is not Button btn || btn.Tag is not NotrufPhrase phrase)
            return;

        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.Clipboard is not null)
        {
            await topLevel.Clipboard.SetTextAsync(phrase.Text);
        }

        _copiedPhraseId = phrase.Id;
        RenderPhrases(ActiveScenario);

        await Task.Delay(1500);
        if (_copiedPhraseId == phrase.Id)
        {
            _copiedPhraseId = null;
            RenderPhrases(ActiveScenario);
        }
    }

    private async void OnCopyNoteClick(object? sender, RoutedEventArgs e)
    {
        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(NoteKeywordBox.Text))
            parts.Add($"Stichwort: {NoteKeywordBox.Text.Trim()}");
        if (!string.IsNullOrWhiteSpace(NoteLocationBox.Text))
            parts.Add($"Ort: {NoteLocationBox.Text.Trim()}");
        if (!string.IsNullOrWhiteSpace(NoteReportBox.Text))
            parts.Add($"Meldebild: {NoteReportBox.Text.Trim()}");

        if (parts.Count == 0)
            return;

        var topLevel = TopLevel.GetTopLevel(this);
        if (topLevel?.Clipboard is not null)
        {
            await topLevel.Clipboard.SetTextAsync(string.Join(" | ", parts));
            CopyNoteButton.Content = "Kopiert ✓";
            CopyNoteButton.Classes.Set("copied", true);
            await Task.Delay(1400);
            CopyNoteButton.Content = "Notiz kopieren";
            CopyNoteButton.Classes.Set("copied", false);
        }
    }

    private void OnNoteTextChanged(object? sender, TextChangedEventArgs e)
    {
        UpdateResetAndNoteIndicators();
    }

    // --- Hold-to-Reset (0,75 s) ---

    private void OnHoldResetPointerPressed(object? sender, PointerPressedEventArgs e)
    {
        if (!e.GetCurrentPoint(HoldResetBorder).Properties.IsLeftButtonPressed)
            return;

        _isHoldingReset = true;
        _holdStartUtc = DateTime.UtcNow;
        e.Pointer.Capture(HoldResetBorder);
        ResetButtonLabel.Text = "Halten zum Leeren...";
        _holdTimer.Start();
        e.Handled = true;
    }

    private void OnHoldResetPointerReleased(object? sender, PointerReleasedEventArgs e)
    {
        CancelHoldReset();
        e.Pointer.Capture(null);
    }

    private void OnHoldResetPointerCaptureLost(object? sender, PointerCaptureLostEventArgs e)
    {
        CancelHoldReset();
    }

    private void OnHoldTimerTick(object? sender, EventArgs e)
    {
        if (!_isHoldingReset)
        {
            _holdTimer.Stop();
            return;
        }

        var elapsed = (DateTime.UtcNow - _holdStartUtc).TotalMilliseconds;
        var pct = Math.Clamp((elapsed / HoldDurationMs) * 100.0, 0.0, 100.0);
        SetHoldProgress(pct);

        if (elapsed >= HoldDurationMs)
        {
            CancelHoldReset();
            ExecuteCallReset();
        }
    }

    private void CancelHoldReset()
    {
        _isHoldingReset = false;
        _holdTimer.Stop();
        SetHoldProgress(0.0);
        ResetButtonLabel.Text = "Neuer Anruf (halten)";
    }

    private void SetHoldProgress(double pct)
    {
        HoldProgressGrid.ColumnDefinitions[0].Width = new GridLength(pct, GridUnitType.Star);
        HoldProgressGrid.ColumnDefinitions[1].Width = new GridLength(Math.Max(0.0, 100.0 - pct), GridUnitType.Star);
    }

    private void ExecuteCallReset()
    {
        _checkedItems.Clear();
        _copiedPhraseId = null;
        NoteLocationBox.Text = string.Empty;
        NoteReportBox.Text = string.Empty;
        NoteKeywordBox.Text = string.Empty;

        RenderActiveScenario();
        UpdateResetAndNoteIndicators();
    }
}