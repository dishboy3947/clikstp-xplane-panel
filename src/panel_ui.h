// The panel itself, drawn with Dear ImGui from a PanelState. No X-Plane here: the plugin calls it inside its window,
// and tools/preview.cpp calls it headless to render screenshots.
#pragma once

#include <functional>
#include <string>
#include <vector>

#include "panel_state.h"

struct ImFont;

namespace clikstp {

struct PanelFonts {
    ImFont* ui = nullptr;       // Roboto, for everything else
    ImFont* screen = nullptr;   // Cousine (monospace), for the pad's screen
    ImFont* note = nullptr;    // Roboto, smaller: indicators and notes
};

struct PanelActions {
    std::function<void(const std::string&)> selectTool;
    std::function<void()> startApp;
    std::function<void()> openPage;   // the CLIKSTP page in a browser
    // One encoder click: control "left", "right" or "big"; action "cw", "ccw" or "click" (the knob's press).
    std::function<void(const std::string& control, const std::string& action)> input;
    // The listed tools' ids in their new order (dragged, or moved with the arrows).
    std::function<void(const std::vector<std::string>&)> reorderTools;
};

// What the UI remembers between frames: which tool it last scrolled to, and the encoder button being held.
struct PanelMemory {
    std::string scrolledTo;
    uint64_t seenGeneration = ~0ull;
    std::string held;            // "left/cw"... while a turn button is held down
    double nextTurn = 0;         // ImGui time of the held button's next repeat
};

// A held turn button: one click on the press, then after HoldDelay one every HoldEvery (about 11 a second), like
// spinning the knob. The same timing as the CLIKSTP page.
constexpr double HoldDelay = 0.38;
constexpr double HoldEvery = 0.09;

// Adds the default style (dark, like the CLIKSTP page's panel mode) to the current ImGui context.
void ApplyPanelStyle();

// Draws the whole panel into the current ImGui frame, filling the display.
void DrawPanel(const PanelState& state, const PanelFonts& fonts, const PanelActions& actions, PanelMemory& memory);

}  // namespace clikstp
