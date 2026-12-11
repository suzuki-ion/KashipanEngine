#include "Scene/Components/Script/ScriptBindings.h"

#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

// 各カテゴリの登録処理は Bindings/ 配下に分割している（共有定義は ScriptBindingsInternal.h）。
// このファイルは登録順の管理と、スクリプト実行中のコンテキスト管理だけを担当する。

namespace KashipanEngine {

namespace {

/// @brief 現在実行中のスクリプトのオーナーコンテキスト（ScriptExecutionScopeで設定される）
ObjectContext *gCurrentObjectContext = nullptr;
SceneContext *gCurrentSceneContext = nullptr;

constexpr asPWORD kScriptBindingDataKey = 0x4b534244;
void CleanupScriptBindingData(asIScriptEngine *engine) {
    delete static_cast<ScriptBindingsInternal::ScriptBindingData *>(engine->GetUserData(kScriptBindingDataKey));
}

} // namespace

namespace ScriptBindingsInternal {

ScriptBindingData &BindingData(asIScriptEngine *engine) {
    if (!engine) engine = asGetActiveContext()->GetEngine();
    auto *data = static_cast<ScriptBindingData *>(engine->GetUserData(kScriptBindingDataKey));
    if (!data) {
        data = new ScriptBindingData;
        engine->SetUserData(data, kScriptBindingDataKey);
        engine->SetEngineUserDataCleanupCallback(CleanupScriptBindingData, kScriptBindingDataKey);
    }
    return *data;
}

} // namespace ScriptBindingsInternal

void RegisterEngineScriptBindings(asIScriptEngine *engine) {
    if (!engine) return;
    using namespace ScriptBindingsInternal;

    RegisterMathTypes(engine);
    RegisterDebugDrawBindings(engine);
    // Tag はコンポーネント共通メソッド（GetTag等）が参照するため、コンポーネント登録より先に登録する
    RegisterTagType(engine);
    RegisterLightTypeEnum(engine);
    RegisterTextRendererEnums(engine);
    RegisterSkinQualityEnum(engine);
    // Transform は Object::GetTransform() が参照するため、Object/Scene より先に登録する
    RegisterTransformType(engine);
    // Collider（ICollider基底）は HitInfo の selfCollider/otherCollider が参照するため、
    // Object/Scene（HitInfoを含む）より先に登録する
    RegisterColliderBaseType(engine);
    // WindowObject（IWindowObjectComponent基底）は WindowMessageInfo の sourceComponent が参照するため、
    // Object/Scene（WindowMessageInfoを含む）より先に登録する
    RegisterWindowObjectBaseType(engine);
    RegisterWindowMessageConstants(engine);
    // Object/Scene はここで一度に登録する。以降に登録するコンポーネント（MeshRenderer等）は
    // Object@/Scene@ をパラメータ/戻り値として自由に参照できる（型・メソッドとも登録済みのため）
    RegisterObjectTypes(engine);

    // コンポーネント。他グループの型を参照するものは参照先より後に登録する
    // （SkinnedMeshRenderer→Animator、ScreenBufferViewport→MeshFilter/SpriteRenderer）
    RegisterCoreComponentTypes(engine);
    RegisterAudioComponentTypes(engine);
    RegisterRenderComponentTypes(engine);
    RegisterPhysicsComponentTypes(engine);
    RegisterUIComponentTypes(engine);
    RegisterPostEffectComponentTypes(engine);

    RegisterJsonBindings(engine);
    // GameEvent は Json（GetPayload / EmitEvent の引数）を参照するため、Json 登録より後に呼ぶ
    RegisterGameEventBindings(engine);
    RegisterEasingBindings(engine);
    RegisterMathUtilBindings(engine);
    RegisterMathFunctionBindings(engine);
    // WaveFunctionCollapseはJson型（SaveToJson/LoadFromJson）を参照するため、Json登録より後に呼ぶ
    RegisterWaveFunctionCollapseBindings(engine);
    // StageGridBuilderはWaveFunctionCollapse型・Vector3型を参照するため、それらの登録より後に呼ぶ
    RegisterStageGenerationBindings(engine);
    RegisterRandomBindings(engine);
    RegisterGlobalFunctions(engine);
}

ScriptExecutionScope::ScriptExecutionScope(ObjectContext *objectContext, SceneContext *sceneContext)
    : prevObjectContext_(gCurrentObjectContext), prevSceneContext_(gCurrentSceneContext) {
    gCurrentObjectContext = objectContext;
    gCurrentSceneContext = sceneContext;
}

ScriptExecutionScope::~ScriptExecutionScope() {
    gCurrentObjectContext = prevObjectContext_;
    gCurrentSceneContext = prevSceneContext_;
}

ObjectContext *ScriptExecutionScope::GetCurrentObjectContext() { return gCurrentObjectContext; }
SceneContext *ScriptExecutionScope::GetCurrentSceneContext() { return gCurrentSceneContext; }

} // namespace KashipanEngine
