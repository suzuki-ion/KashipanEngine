#include "../ActionCommon.as"

// 会話ボックスの案内（プレハブ：ActionTutorialZone）。オブジェクトの位置（x）からwidthの範囲にプレイヤーがいる間、
// 会話ボックスにtext（英語表示ではtextEn）を出す。表示はActionStageControllerが行う（シーン変数 Action.Dialog）。
// エディター上では、子の「Area」が範囲を示す（実行時は隠す）。
class ActionTutorialZone : ScriptComponentBehavior {
    [SerializeField, Tooltip("案内を出す範囲の幅（オブジェクトの位置から右へ、m）")]
    float width = 8.0f;
    [SerializeField, TextArea(2, 4), Tooltip("日本語の案内文")]
    string text = "";
    [SerializeField, TextArea(2, 4), Tooltip("英語の案内文（空なら日本語を使う）")]
    string textEn = "";

    ActionContext@ ctx = ActionContext();
    bool ready = false, showing = false;

    void Start() {
        ready = ctx.Initialize();
        Object@ area = ActionFindChild(GetOwnerObject(), "Area");
        if (area !is null) area.SetActive(false);
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        float x = GetTransform().GetWorldPosition().x;
        bool inside = ctx.playerPos.x >= x && ctx.playerPos.x < x + width;
        string owner;
        owner = SceneValue("Action.DialogOwner", owner);
        string id = GetOwnerObject().GetUUID();
        if (inside) {
            GetScene().SetVariable("Action.Dialog", TownTr(text, textEn == "" ? text : textEn));
            GetScene().SetVariable("Action.DialogOwner", id);
        } else if (showing && owner == id) {
            GetScene().SetVariable("Action.Dialog", "");
            GetScene().SetVariable("Action.DialogOwner", "");
        }
        showing = inside;
    }
}
