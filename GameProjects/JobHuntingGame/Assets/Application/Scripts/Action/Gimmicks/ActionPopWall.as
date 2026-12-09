#include "../ActionCommon.as"

// 奥から出てくる壁・足場（プレハブ：ActionPopWall）。シーンに置いた位置が「せり出したとき」の位置。
// 信号 Signal.<signal> がオンになると奥（Z+depth）から手前へせり出す。invertedなら逆（オンで奥へ引っ込む＝扉）。
// 手前に出るまではプレイヤーと同じ奥行きに無いので、ぶつからない。大きさはオブジェクトのスケールで決める。
// 出てくる場所は、足元に光る目印を出して知らせる。
class ActionPopWall : ScriptComponentBehavior {
    [SerializeField, Tooltip("反応する信号の名前（同じ名前のスイッチと組み合わせる）")]
    string signal = "A";
    [SerializeField, Tooltip("trueなら信号オンで奥へ引っ込む（扉として使う）")]
    bool inverted = false;
    [SerializeField, Tooltip("引っ込んだときに奥へ下がる距離（m）")]
    float depth = 6.0f;
    [SerializeField, Tooltip("せり出す速さ（1秒あたりの割合）")]
    float speed = 2.2f;

    ActionContext@ ctx = ActionContext();
    Object@ marker;
    Vector3 front;
    float progress = 0;
    bool ready = false;

    void Start() {
        ready = ctx.Initialize();
        front = GetTransform().GetTranslate();
        progress = inverted ? 1 : 0;
        Vector3 scale = GetTransform().GetScale(), world = GetTransform().GetWorldPosition();
        @marker = ActionGlow(GetScene(), "ActionPopWallMarker", "PrimitiveMesh-Box", Vector3(world.x, world.y - scale.y * .5f + .02f, -.4f), Vector3(scale.x, .04f, .12f), Vector4(.3f, .6f, .8f, 1));
        Place();
    }
    void Place() {
        float eased = progress * progress * (3 - 2 * progress);
        GetTransform().SetTranslate(front + Vector3(0, 0, depth * (1 - eased)));
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        bool extended = ctx.signals.Get(signal) != inverted;
        progress = Clamp(progress + (extended ? 1 : -1) * ctx.dt * speed, 0, 1);
        Place();
        ActionSetColor(marker, extended ? Vector4(.5f, 1, 1, 1) : Vector4(.25f, .45f, .6f, 1));
    }
}
