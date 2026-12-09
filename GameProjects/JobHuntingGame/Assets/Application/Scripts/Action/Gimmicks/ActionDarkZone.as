#include "../ActionCommon.as"

// 暗い場所（プレハブ：ActionDarkZone）。オブジェクトの位置が範囲の左下で、sizeの幅・高さの範囲を暗くする。
// 弱い負のライトを格子状に並べ、1つ1つは光の範囲（有効なLightZone：ランタン・灯した街灯など）の近くで弱まるので、
// 光の周りだけ闇に穴が開いたように見える。
// 範囲にかかる地面（名前が ActionGround のオブジェクト）は前面の辺だけを光らせ、形が分かるようにする。
// 範囲の中ではプレイヤーの周りも薄く光らせる（ランタンを持っていないときだけ）。
// エディター上では、子の「Area」が範囲を示す（実行時は隠す）。
class ActionDarkZone : ScriptComponentBehavior {
    [SerializeField, Tooltip("暗くする範囲の幅・高さ（左下からの大きさ、m）")]
    Vector3 size = Vector3(32.0f, 10.0f, 0.0f);
    [SerializeField, Tooltip("闇の濃さ（負のライト1つあたりの強さ）。大きいほど暗い")]
    float strength = 1.0f;
    [SerializeField, Tooltip("闇のライトを並べる間隔。小さいほどむらが減るがライトが増える")]
    float spacing = 3.0f;
    [SerializeField, Tooltip("辺を光らせる地面の奥行き（地面の前面の位置に線を引く）")]
    float groundDepth = 8.0f;

    ActionContext@ ctx = ActionContext();
    array<Light@>@ darkLights = array<Light@>();
    array<Vector3>@ darkPositions = array<Vector3>();
    Light@ playerGlow; Object@ playerGlowObject;
    Vector3 origin;
    bool ready = false;

    void Start() {
        ready = ctx.Initialize();
        Scene@ scene = GetScene();
        Object@ area = ActionFindChild(GetOwnerObject(), "Area");
        if (area !is null) area.SetActive(false);
        origin = GetTransform().GetWorldPosition();
        float step = Max(spacing, 1.0f);
        for (float y = origin.y + 1.2f; y < origin.y + size.y; y += step) {
            for (float x = origin.x + step * .5f; x < origin.x + size.x; x += step) {
                Light@ dark = TownLight(scene, Vector3(x, y, -1.2f), Vector4(1, 1, 1, 1), -strength, "ActionDarkness");
                dark.SetRadius(step * 1.4f); dark.SetDecay(1); dark.SetCastShadows(false);
                darkLights.insertLast(dark); darkPositions.insertLast(Vector3(x, y, 0));
            }
        }
        @playerGlow = TownLight(scene, origin, Vector4(.7f, .8f, 1, 1), 0, "ActionPlayerGlow");
        playerGlow.SetRadius(2.6f); playerGlow.SetCastShadows(false);
        array<Object@>@ glows = scene.GetObjects("ActionPlayerGlow");
        if (glows.length() > 0) @playerGlowObject = glows[glows.length() - 1];
        OutlineGround();
    }
    // 範囲にかかる地面・壁・天井の前面の辺（上辺・下辺・左右の縦辺）を光らせる
    void OutlineGround() {
        float left = origin.x, right = origin.x + size.x, bottom = origin.y, top = origin.y + size.y;
        float z = -groundDepth * .5f - .02f;
        array<Object@>@ grounds = GetScene().GetObjects("ActionGround");
        for (uint i = 0; i < grounds.length(); ++i) {
            Vector3 c = grounds[i].GetTransform().GetWorldPosition(), s = grounds[i].GetTransform().GetScale();
            float x0 = c.x - s.x * .5f, x1 = c.x + s.x * .5f, y1 = c.y + s.y * .5f, y0 = c.y - s.y * .5f;
            float l = Max(x0, left), r = Min(x1, right);
            if (r <= l || y1 < bottom - 2 || y0 > top + 1) continue;
            Edge(Vector3((l + r) * .5f, y1, z), Vector3(r - l, .05f, .02f));
            if (y0 > bottom - 1) Edge(Vector3((l + r) * .5f, y0, z), Vector3(r - l, .05f, .02f));
            float low = Max(y0, y1 - 3), height = y1 - low;
            if (x0 >= left && x0 <= right) Edge(Vector3(x0, low + height * .5f, z), Vector3(.05f, height, .02f));
            if (x1 >= left && x1 <= right) Edge(Vector3(x1, low + height * .5f, z), Vector3(.05f, height, .02f));
        }
    }
    void Edge(const Vector3 &in center, const Vector3 &in scale) {
        ActionGlow(GetScene(), "ActionDarkEdge", "PrimitiveMesh-Box", center, scale, Vector4(.35f, .55f, .75f, 1));
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        // 光源：有効なLightZone（ランタン・灯した街灯・チェックポイントなど）
        array<Object@>@ zones = GetScene().GetObjects("LightZone");
        for (uint i = 0; i < darkLights.length(); ++i) {
            float factor = 1;
            for (uint s = 0; s < zones.length(); ++s) {
                if (!zones[s].IsActive()) continue;
                Vector3 d = darkPositions[i] - zones[s].GetTransform().GetWorldPosition(); d.z = 0;
                float r = zones[s].GetTransform().GetWorldScale().x * 1.25f;
                float t = Clamp((d.Length() - r * .55f) / (r * .6f), 0, 1);
                factor = Min(factor, t * t * (3 - 2 * t));
            }
            darkLights[i].SetIntensity(-strength * factor);
        }
        bool carried = false;
        carried = SceneValue("Action.LanternCarried", carried);
        bool inside = ctx.playerPos.x > origin.x && ctx.playerPos.x < origin.x + size.x && ctx.playerPos.y > origin.y - 2 && ctx.playerPos.y < origin.y + size.y;
        if (playerGlowObject !is null) playerGlowObject.GetTransform().SetTranslate(ctx.playerPos + Vector3(0, .3f, -1.2f));
        playerGlow.SetIntensity(inside && !carried ? .8f : 0);
    }
}
