#include "../ActionCommon.as"

// トゲ（プレハブ：ActionSpikes）。オブジェクトの位置が左端の床。触れるとダメージ。
// count本のトゲを0.5m間隔で並べ、子の「Plate」（台座）を幅に合わせて伸ばす。
// hiddenInDarkなら、光の範囲（LightZone）に入るまで見えない（暗い場所用）。
class ActionSpikes : ScriptComponentBehavior {
    [SerializeField, Tooltip("トゲの本数（0.5m間隔）")]
    int count = 6;
    [SerializeField, Tooltip("暗い場所用：光が当たるまで見えない")]
    bool hiddenInDark = false;

    ActionContext@ ctx = ActionContext();
    Object@ plate;
    array<Object@>@ cones = array<Object@>();
    bool visible = true, ready = false;

    void Start() {
        ready = ctx.Initialize();
        float width = float(Max(count, 1)) * .5f;
        @plate = ActionFindChild(GetOwnerObject(), "Plate");
        if (plate !is null) {
            plate.GetTransform().SetTranslate(Vector3(width * .5f, .05f, 0));
            plate.GetTransform().SetScale(Vector3(width, .1f, 1.2f));
        }
        for (int i = 0; i < count; ++i) {
            Object@ cone = TownMesh(GetScene(), "ActionSpike", "PrimitiveMesh-Cone", Vector3(.25f + float(i) * .5f, .3f, 0), Vector3(.38f, .5f, .38f), Vector4(.85f, .2f, .2f, 1));
            cone.GetTransform().SetParentObject(GetOwnerObject());
            cone.GetTransform().SetTranslate(Vector3(.25f + float(i) * .5f, .3f, 0));
            cones.insertLast(cone);
        }
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        float width = float(Max(count, 1)) * .5f;
        Vector3 center = GetTransform().GetWorldPosition() + Vector3(width * .5f, .3f, 0);
        if (hiddenInDark) {
            bool lit = ActionIsLit(ctx, center, .6f);
            if (lit != visible) {
                visible = lit;
                if (plate !is null) plate.SetActive(lit);
                for (uint i = 0; i < cones.length(); ++i) cones[i].SetActive(lit);
            }
        }
        if (ctx.TouchesPlayer(center, Vector3(width * .5f - .05f, .3f, .5f))) ctx.Hurt(center.x);
    }
}
