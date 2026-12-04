#include "../LightTown/TownState.as"

// アクションステージの一覧（Assets/Application/Data/ActionStages.json）と、
// 街の状態から見た解放条件・クリア状況をまとめる。
// 解放条件：最初のステージ（チュートリアル）はいつでも挑戦できる。それ以外は
// チュートリアルをクリア済みで、街に建てた街灯の数が requiredStreetlights 以上であること。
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
    bool Unlocked(TownState@ state, Json@ stage) {
        if (stage is null) return false;
        if (stage.GetString("id") == entries.At(0).GetString("id")) return true;
        if (!Cleared(state, entries.At(0).GetString("id"))) return false;
        return state.StreetlightCount() >= int(stage.GetInt("requiredStreetlights"));
    }
    string LockReason(TownState@ state, Json@ stage) {
        if (Unlocked(state, stage)) return "";
        if (!Cleared(state, entries.At(0).GetString("id"))) return TownTr("先に「", "Clear \"") + Name(entries.At(0)) + TownTr("」をクリア", "\" first");
        return TownTr("街灯をあと", "Build ") + (int(stage.GetInt("requiredStreetlights")) - state.StreetlightCount()) + TownTr("本建てると挑戦できる", " more streetlights to unlock");
    }
}
