#include "../ActionCommon.as"

// 動く床（プレハブ：ActionMover）。置いた位置と、そこからtravelだけ離れた位置を往復する。
// 本体はスケール(1,1,1)のまま当たり判定の大きさをsizeにし、見た目は子の「Visual」を拡大する。
// そのため、子として置いたもの（別の動く床・大砲など）は拡大されず、そのまま一緒に動く。
// 親子でつなぐと、親の動きに子の動きが重なって複雑な軌道になる。
// signalを指定すると、その信号がオンの間だけ動く。
class ActionMover : ScriptComponentBehavior {
    [SerializeField, Tooltip("置いた位置から往復先までのずれ（親がいれば親から見たずれ）")]
    Vector3 travel = Vector3(0.0f, 2.5f, 0.0f);
    [SerializeField, Tooltip("1往復にかかる時間（秒）")]
    float period = 4.0f;
    [SerializeField, Tooltip("床の大きさ（幅・厚さ・奥行き）")]
    Vector3 size = Vector3(3.0f, 0.5f, 3.0f);
    [SerializeField, Tooltip("この信号がオンの間だけ動く（空なら常に動く）")]
    string signal = "";

    ActionContext@ ctx = ActionContext();
    Object@ visual;
    Vector3 start;
    float phase = 0;
    bool ready = false;

    void Start() {
        ready = ctx.Initialize();
        start = GetTransform().GetTranslate();
        BoxCollider@ box;
        if (GetComponent(@box)) box.SetSize(size);
        @visual = ActionFindChild(GetOwnerObject(), "Visual");
        if (visual !is null) { visual.GetTransform().SetTranslate(Vector3()); visual.GetTransform().SetScale(size); }
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        bool active = signal == "" || ctx.signals.Get(signal);
        if (visual !is null) ActionSetColor(visual, active ? Vector4(.55f, .8f, .55f, 1) : Vector4(.4f, .5f, .4f, 1));
        if (!active) return;
        phase += ctx.dt;
        float t = .5f - .5f * Cos(phase / Max(period, .1f) * 6.2831853f);
        GetTransform().SetTranslate(start + travel * t);
    }
}
