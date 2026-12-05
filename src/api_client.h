// Keeps a PanelState up to date from the CLIKSTP app, on its own thread, and sends the panel's clicks back.
// X-Plane's thread only ever takes a snapshot (a quick copy under a lock) and queues requests: it never waits on
// the network.
#pragma once

#include <atomic>
#include <condition_variable>
#include <deque>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include "panel_state.h"

namespace clikstp {

class ApiClient {
public:
    ApiClient() = default;
    ~ApiClient() { Stop(); }
    ApiClient(const ApiClient&) = delete;
    ApiClient& operator=(const ApiClient&) = delete;

    void Start(int port);
    void Stop();

    // While the panel is on screen it asks four times a second; hidden, every two seconds (just to know whether
    // the app is there, so it's right the moment it opens).
    void SetVisible(bool visible);

    PanelState Snapshot() const;

    // Queued; sent from the worker thread. The next status shows the result.
    void SelectTool(const std::string& id);
    void StartApp();

    // One click of an encoder ("left", "right", "big"; "cw", "ccw" or "click", the knob's press). Clicks that pile up
    // while a request is on its way go together in the next one, so a held button stops the moment it's let go.
    void Input(const std::string& control, const std::string& action);

    // The tools the panel lists, in their new order. Saved into tools.json's "order": the listed tools take the
    // places the listed tools had, the rest (other layers, other sims, hidden) keep theirs, as on the CLIKSTP page.
    // Shown at once; the next status confirms it (or puts it back, if it couldn't be saved).
    void ReorderTools(const std::vector<std::string>& listed);

    int Port() const { return port_; }

private:
    struct PendingInput {
        std::string control, action;
        int count = 0;
    };

    void Run();
    void Poll();
    void SaveOrder(const std::vector<std::string>& listed);

    int port_ = 8780;
    std::thread thread_;
    std::atomic<bool> stop_{false};
    std::atomic<bool> visible_{false};

    mutable std::mutex mutex_;
    std::condition_variable wake_;
    PanelState state_;
    std::deque<std::pair<std::string, std::string>> posts_;   // (path, body)
    std::deque<PendingInput> inputs_;
    std::vector<std::string> order_;                            // the latest reorder, waiting to be saved
    bool orderPending_ = false;
    bool poke_ = false;                                         // ask for the status now (the panel just opened)
};

}  // namespace clikstp
