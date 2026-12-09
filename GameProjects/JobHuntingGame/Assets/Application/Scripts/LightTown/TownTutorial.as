#include "TownState.as"
#include "TownPresentation.as"

// 街づくりの初回チュートリアル。初めて街に来たときだけ、画面左の会話ボックスで順番に説明する。
// 操作が必要な手順（街灯を建てる・建築メニューを開く）は、その操作をすると自動で次へ進む。
// 「次へ」で手動で進めることも、「スキップ」で終えることもできる。
// 終えたら保存データの townTutorialDone を立てる（古いセーブはキーが無いので表示しない）。
class TownTutorialStep {
    string text;
    int waitFor = 0;   // 0: 「次へ」で進む / 1: 建築メニューを開く / 2: 街灯を1本以上建てる / 3: 道路を1マス以上敷く
}
class TownTutorial {
    Scene@ scene; TownState@ state;
    TownUI@ ui = TownUI();
    array<TownTutorialStep@>@ steps = array<TownTutorialStep@>();
    TextRenderer@ body; TextRenderer@ progress;
    int index = 0;
    bool active = false, shown = true;
    int startStreetlights = 0, startRoads = 0;
    // 画面上のボックスの範囲（左上原点の論理座標）。ここでのクリックは建築に使わない
    float left = 20, top = 138, width = 640, height = 150;

    void Add(const string &in jp, const string &in en, int waitFor = 0) {
        TownTutorialStep@ s = TownTutorialStep(); s.text = TownTr(jp, en); s.waitFor = waitFor; steps.insertLast(s);
    }
    void Initialize(Scene@ owner, TownState@ data) {
        @scene = owner; @state = data;
        active = !state.data.GetBool("townTutorialDone", true);
        if (!active) return;
        Add("ここがあなたの街「ライトタウン」。\n明るいマスが開拓済みの土地で、暗いマスはまだ未開拓。\nアクションステージを初めてクリアするたびに、開拓地が外側へ広がる。",
            "This is your town, Light Town.\nBright cells are claimed land; dark cells are still unclaimed.\nEach first clear of an action stage expands your land outward.");
        Add("B キー（または左下の「建築」）で建築メニューを開こう。",
            "Press B (or the Build button) to open the build menu.", 1);
        Add("メニューから「街灯」を選び、開拓済みのマスをクリックして建てよう。\n街灯は周りを照らし、施設を動かすのに欠かせない。",
            "Choose Streetlight and click a claimed cell to build it.\nStreetlights light up their surroundings and power your facilities.", 2);
        Add("施設は「道路に面していて」「街灯に照らされている」と稼働する。\n道路を選んで左ドラッグすると、続けて敷ける。",
            "Facilities work when they face a road and are lit by a streetlight.\nSelect Road and left-drag to lay several at once.", 3);
        Add("前のステージをクリアし、街灯の数や繁栄度などを条件まで育てると、次のステージに挑める。\nステージをクリアすると、建てられる建物の段階も上がる。「ステージ [Tab]」から出発しよう。",
            "Clear the previous stage and grow streetlights and prosperity to unlock the next one.\nClearing stages also unlocks higher-tier buildings. Head out from Stages [Tab].");
        Add("ショップの建物が稼働していれば、超ジャンプや空中ジャンプなどの能力を買える。\n街を育てて、アクションを有利にしていこう。",
            "With a working shop, you can buy abilities like Super Jump and Air Jump.\nGrow your town to make the action easier.");
        startStreetlights = state.StreetlightCount();
        startRoads = RoadCount();

        ui.Initialize(owner);
        ui.layer = 70;
        ui.Rect(left + width * .5f, top + height * .5f, width, height, Vector4(.02f, .05f, .07f, .9f));
        ui.Text(TownTr("案内人", "Guide"), left + 18, top + 10, 17);
        @progress = ui.Text("", left + width - 70, top + 10, 15);
        @body = ui.Text("", left + 18, top + 36, 18);
        ui.Button(TownTr("次へ [Enter]", "Next [Enter]"), left + width - 280, top + height - 30);
        ui.Button(TownTr("スキップ", "Skip"), left + width - 110, top + height - 30);
        Refresh();
    }
    int RoadCount() {
        Json@ list = state.Buildings(); int count = 0;
        for (uint i = 0; i < list.Size(); ++i) if (list.At(i).GetInt("kind") == 6) ++count;
        return count;
    }
    void Refresh() {
        TownTutorialStep@ s = steps[uint(index)];
        string hint = s.waitFor == 1 ? TownTr("\n（建築メニューを開くと次へ進む）", "\n(Opens the next step when the menu is open)")
                    : (s.waitFor == 2 ? TownTr("\n（街灯を建てると次へ進む）", "\n(Continues once a streetlight is built)")
                    : (s.waitFor == 3 ? TownTr("\n（道路を敷くと次へ進む）", "\n(Continues once a road is laid)") : ""));
        body.SetText(s.text + hint);
        progress.SetText((index + 1) + " / " + steps.length());
    }
    // 画面上の論理座標（左上原点）がボックスの上か
    bool Contains(float x, float y) { return active && shown && x >= left && x <= left + width && y >= top && y <= top + height; }
    void Show(bool visible) {
        if (!active || visible == shown) return;
        shown = visible; ui.Show(visible);
    }
    void Next() {
        ++index;
        if (index >= int(steps.length())) { Finish(); return; }
        Refresh();
    }
    void Finish() {
        active = false; shown = false; ui.Show(false);
        state.data.SetBool("townTutorialDone", true);
        state.Save();
    }
    void Update(bool buildMenuOpen) {
        if (!active || !shown) return;
        int clicked = ui.Clicked();
        if (clicked == 1) { Finish(); return; }
        TownTutorialStep@ s = steps[uint(index)];
        bool done = clicked == 0 || IsCommandTriggered("Submit");
        if (s.waitFor == 1 && buildMenuOpen) done = true;
        if (s.waitFor == 2 && state.StreetlightCount() > startStreetlights) done = true;
        if (s.waitFor == 3 && RoadCount() > startRoads) done = true;
        if (done) { startStreetlights = state.StreetlightCount(); startRoads = RoadCount(); Next(); }
    }
}
