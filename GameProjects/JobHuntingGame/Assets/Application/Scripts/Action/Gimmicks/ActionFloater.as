#include "../ActionCommon.as"

// 浮遊する敵（プレハブ：ActionFloater）。置いた位置と、そこからtravelだけ離れた位置を行き来する。
// 踏むと高く跳ねられる（倒れない踏み台）。横から触れるとダメージ。
// 子の「WingL」「WingR」が羽ばたき、踏まれると本体がつぶれる。
class ActionFloater : ScriptComponentBehavior {
    [SerializeField, Tooltip("置いた位置から往復先までのずれ（m）")]
    Vector3 travel = Vector3(10.0f, 0.0f, 0.0f);
    [SerializeField, Tooltip("1往復にかかる時間（秒）")]
    float period = 4.5f;
    [SerializeField, Tooltip("踏んだときに跳ねる強さ（ジャンプ力の倍率）")]
    float bouncePower = 1.3f;

    ActionContext@ ctx = ActionContext();
    Object@ wingL; Object@ wingR;
    Vector3 start, baseScale;
    float phase = 0, squash = 0;
    bool ready = false;

    void Start() {
        ready = ctx.Initialize();
        start = GetTransform().GetTranslate(); baseScale = GetTransform().GetScale();
        @wingL = ActionFindChild(GetOwnerObject(), "WingL");
        @wingR = ActionFindChild(GetOwnerObject(), "WingR");
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        phase += ctx.dt;
        float t = .5f - .5f * Cos(phase / Max(period, .1f) * 6.2831853f);
        Vector3 position = start + travel * t;
        GetTransform().SetTranslate(position);
        if (squash > 0) squash -= ctx.dt;
        float s = squash > 0 ? 1 - squash * 1.5f : 1.0f;
        GetTransform().SetScale(Vector3(baseScale.x * (1 + (1 - s) * .45f), baseScale.y * s, baseScale.z));
        float flap = Sin(ctx.clock * 14) * .35f;
        if (wingL !is null) wingL.GetTransform().SetRotate(Vector3(0, 0, flap));
        if (wingR !is null) wingR.GetTransform().SetRotate(Vector3(0, 0, -flap));
        // 踏みつけ：上から落ちてきたら跳ね返す（倒れない）
        Vector3 world = GetTransform().GetWorldPosition();
        float feet = ctx.PlayerFeet();
        if (Abs(ctx.playerPos.x - world.x) < .95f && feet > world.y && feet < world.y + .75f && ctx.velocityY <= 0) {
            ctx.Launch(bouncePower); squash = .25f;
            return;
        }
        if (ctx.TouchesPlayer(world, Vector3(.5f, .4f, .5f))) ctx.Hurt(world.x);
    }
}
