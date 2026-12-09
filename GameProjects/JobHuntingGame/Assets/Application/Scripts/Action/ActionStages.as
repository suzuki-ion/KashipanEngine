#include "../LightTown/TownState.as"

// アクションステージの一覧（Assets/Application/Data/ActionStages.json）と、
// 街の状態から見た解放条件・クリア状況をまとめる。
// 解放条件：
//   - 1つ前のステージをクリアしていること（最初のステージはいつでも挑戦できる）
//   - 街のパラメーターが条件を満たしていること
//     requiredStreetlights（街灯の本数）/ requiredProsperity（繁栄度）/ requiredHappiness（幸福度）/ requiredSafety（治安）
class ActionStageCatalog {
    Json@ entries;
    bool Load() {
        Json@ source = LoadJsonFile("Assets/Application/Data/ActionStages.json");
        if (source is null) return false;
        @entries = source.GetJson("stages");
        return entries !is null && entries.IsArray() && entries.Size() > 0;
    }
    uint Count() { return entries is null ? 0 : entries.Size(); }
    Json@ At(int index) { return index >= 0 && index < int(Count()) ? entries.At(uint(index)) : null; }
    int Index(const string &in id) { for (uint i = 0; i < Count(); ++i) if (entries.At(i).GetString("id") == id) return int(i); return -1; }
    string Name(Json@ stage) { return TownTr(stage.GetString("name"), stage.GetString("nameEn")); }
    string Description(Json@ stage) { return TownTr(stage.GetString("description"), stage.GetString("descriptionEn")); }
    Vector3 Position(Json@ stage) { return Vector3(float(stage.GetFloat("x")), 0, float(stage.GetFloat("z"))); }

    bool Cleared(TownState@ state, const string &in id) {
        if (id == "tutorial" && state.data.GetBool("actionTutorialCleared")) return true;
        return state.data.GetBool("actionCleared_" + id);
    }
    // 未達の条件を並べる（空なら解放済み）
    array<string>@ MissingRequirements(TownState@ state, Json@ stage) {
        array<string>@ missing = array<string>();
        if (stage is null) return missing;
        int index = Index(stage.GetString("id"));
        if (index > 0) {
            Json@ previous = entries.At(uint(index - 1));
            if (!Cleared(state, previous.GetString("id"))) missing.insertLast(TownTr("「", "clear \"") + Name(previous) + TownTr("」をクリア", "\""));
        }
        int lights = int(stage.GetInt("requiredStreetlights"));
        if (state.StreetlightCount() < lights) missing.insertLast(TownTr("街灯 ", "streetlights ") + state.StreetlightCount() + "/" + lights);
        array<string> keys = { "prosperity", "happiness", "safety" };
        array<string> fields = { "requiredProsperity", "requiredHappiness", "requiredSafety" };
        array<string> labels = { TownTr("繁栄度 ", "prosperity "), TownTr("幸福度 ", "happiness "), TownTr("治安 ", "safety ") };
        for (uint i = 0; i < keys.length(); ++i) {
            int need = int(stage.GetInt(fields[i]));
            int have = int(state.data.GetFloat(keys[i]));
            if (need > 0 && have < need) missing.insertLast(labels[i] + have + "/" + need);
        }
        return missing;
    }
    bool Unlocked(TownState@ state, Json@ stage) { return stage !is null && MissingRequirements(state, stage).length() == 0; }
    string LockReason(TownState@ state, Json@ stage) {
        array<string>@ missing = MissingRequirements(state, stage);
        string text;
        for (uint i = 0; i < missing.length(); ++i) text += (i > 0 ? TownTr("、", ", ") : "") + missing[i];
        return text;
    }
    // 解放条件の一覧（選択画面の表示用）
    string RequirementText(Json@ stage) {
        string text = TownTr("条件：", "Needs: ");
        int index = Index(stage.GetString("id"));
        if (index > 0) text += TownTr("前のステージをクリア", "previous stage cleared");
        int lights = int(stage.GetInt("requiredStreetlights"));
        if (lights > 0) text += TownTr(" / 街灯 ", " / streetlights ") + lights;
        array<string> fields = { "requiredProsperity", "requiredHappiness", "requiredSafety" };
        array<string> labels = { TownTr(" / 繁栄度 ", " / prosperity "), TownTr(" / 幸福度 ", " / happiness "), TownTr(" / 治安 ", " / safety ") };
        for (uint i = 0; i < fields.length(); ++i) if (stage.GetInt(fields[i]) > 0) text += labels[i] + stage.GetInt(fields[i]);
        return index == 0 ? TownTr("条件：なし（いつでも挑戦できる）", "Needs: nothing (always open)") : text;
    }
}
