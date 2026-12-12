using System;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Media;
using Avalonia.VisualTree;

namespace CADKit.Desktop.Views;

public partial class RescueOperatorWindow : Window
{
    private const string RescueOperatorUrl = "https://game.rescue-operator.com/";

    private static readonly Geometry MaximizeGeometry =
        Geometry.Parse("M4,4H20V20H4V4M6,6V18H18V6H6Z");

    private static readonly Geometry RestoreGeometry =
        Geometry.Parse("M4,8H8V4H20V16H16V20H4V8M16,8V14H18V6H10V8H16M6,12V18H14V12H6Z");

    private readonly NativeWebView _webView;

    public RescueOperatorWindow()
    {
        InitializeComponent();

        _webView = new NativeWebView
        {
            Source = new Uri(RescueOperatorUrl)
        };

        WebViewHost.Child = _webView;
    }

    protected override void OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)
    {
        base.OnPropertyChanged(change);

        if (change.Property == WindowStateProperty)
        {
            UpdateMaximizeState();
        }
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

    private void OnReloadClick(object? sender, RoutedEventArgs e)
    {
        _webView.Refresh();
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
}