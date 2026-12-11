#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Objects/Components/PostProcessing/BarrelDistortionEffect.h"
#include "Objects/Components/PostProcessing/BloomEffect.h"
#include "Objects/Components/PostProcessing/BoxFilterEffect.h"
#include "Objects/Components/PostProcessing/ChromaticAberrationEffect.h"
#include "Objects/Components/PostProcessing/ColorAdjustEffect.h"
#include "Objects/Components/PostProcessing/DepthOfFieldEffect.h"
#include "Objects/Components/PostProcessing/DissolveEffect.h"
#include "Objects/Components/PostProcessing/DitherEffect.h"
#include "Objects/Components/PostProcessing/DotMatrixEffect.h"
#include "Objects/Components/PostProcessing/FXAAEffect.h"
#include "Objects/Components/PostProcessing/GTAOEffect.h"
#include "Objects/Components/PostProcessing/GaussianFilterEffect.h"
#include "Objects/Components/PostProcessing/GrayscaleEffect.h"
#include "Objects/Components/PostProcessing/MotionBlurEffect.h"
#include "Objects/Components/PostProcessing/OutlineEffect.h"
#include "Objects/Components/PostProcessing/PaletteQuantizeEffect.h"
#include "Objects/Components/PostProcessing/RadialBlurEffect.h"
#include "Objects/Components/PostProcessing/SSAOEffect.h"
#include "Objects/Components/PostProcessing/ScanlineEffect.h"
#include "Objects/Components/PostProcessing/ScreenWideDitherBlendEffect.h"
#include "Objects/Components/PostProcessing/TemporalBlendEffect.h"
#include "Objects/Components/PostProcessing/VignetteEffect.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief ポストプロセスエフェクトのコンポーネントを登録する
/// @details それぞれ内部の Params 構造体を直接は公開せず、フィールドごとの Get/Set をラムダで提供する
void RegisterPostEffectComponentTypes(asIScriptEngine *engine) {
    RegisterComponentType<SSAOEffect>(engine, "SSAOEffect")
        .method("float GetRadius() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().radius; })
        .method("void SetRadius(float)", [](ScriptComponentHandle<SSAOEffect> &eHandle, float v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.radius = v; e.SetParams(p); })
        .method("float GetIntensity() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<SSAOEffect> &eHandle, float v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetPower() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().power; })
        .method("void SetPower(float)", [](ScriptComponentHandle<SSAOEffect> &eHandle, float v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.power = v; e.SetParams(p); })
        .method("float GetBias() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().bias; })
        .method("void SetBias(float)", [](ScriptComponentHandle<SSAOEffect> &eHandle, float v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.bias = v; e.SetParams(p); })
        .method("uint GetSampleCount() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) -> uint32_t {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().sampleCount; })
        .method("void SetSampleCount(uint)", [](ScriptComponentHandle<SSAOEffect> &eHandle, uint32_t v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.sampleCount = v; e.SetParams(p); })
        .method("int GetBlurRadius() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().blurRadius; })
        .method("void SetBlurRadius(int)", [](ScriptComponentHandle<SSAOEffect> &eHandle, int v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.blurRadius = v; e.SetParams(p); })
        .method("float GetDepthThreshold() const", [](const ScriptComponentHandle<SSAOEffect> &eHandle) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SSAOEffect &e = *ePtr; return e.GetParams().depthThreshold; })
        .method("void SetDepthThreshold(float)", [](ScriptComponentHandle<SSAOEffect> &eHandle, float v) {
            SSAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            SSAOEffect &e = *ePtr; auto p = e.GetParams(); p.depthThreshold = v; e.SetParams(p); });

    RegisterComponentType<GTAOEffect>(engine, "GTAOEffect")
        .method("float GetRadius() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().radius; })
        .method("void SetRadius(float)", [](ScriptComponentHandle<GTAOEffect> &eHandle, float v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.radius = v; e.SetParams(p); })
        .method("float GetIntensity() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<GTAOEffect> &eHandle, float v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetPower() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().power; })
        .method("void SetPower(float)", [](ScriptComponentHandle<GTAOEffect> &eHandle, float v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.power = v; e.SetParams(p); })
        .method("float GetBias() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().bias; })
        .method("void SetBias(float)", [](ScriptComponentHandle<GTAOEffect> &eHandle, float v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.bias = v; e.SetParams(p); })
        .method("uint GetDirectionCount() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) -> uint32_t {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().directionCount; })
        .method("void SetDirectionCount(uint)", [](ScriptComponentHandle<GTAOEffect> &eHandle, uint32_t v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.directionCount = v; e.SetParams(p); })
        .method("uint GetStepCount() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) -> uint32_t {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().stepCount; })
        .method("void SetStepCount(uint)", [](ScriptComponentHandle<GTAOEffect> &eHandle, uint32_t v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.stepCount = v; e.SetParams(p); })
        .method("int GetBlurRadius() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().blurRadius; })
        .method("void SetBlurRadius(int)", [](ScriptComponentHandle<GTAOEffect> &eHandle, int v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.blurRadius = v; e.SetParams(p); })
        .method("float GetDepthThreshold() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().depthThreshold; })
        .method("void SetDepthThreshold(float)", [](ScriptComponentHandle<GTAOEffect> &eHandle, float v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.depthThreshold = v; e.SetParams(p); })
        .method("bool GetShowAOOnly() const", [](const ScriptComponentHandle<GTAOEffect> &eHandle) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const GTAOEffect &e = *ePtr; return e.GetParams().showAOOnly; })
        .method("void SetShowAOOnly(bool)", [](ScriptComponentHandle<GTAOEffect> &eHandle, bool v) {
            GTAOEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GTAOEffect &e = *ePtr; auto p = e.GetParams(); p.showAOOnly = v; e.SetParams(p); });

    RegisterComponentType<BloomEffect>(engine, "BloomEffect")
        .method("float GetThreshold() const", [](const ScriptComponentHandle<BloomEffect> &eHandle) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BloomEffect &e = *ePtr; return e.GetParams().threshold; })
        .method("void SetThreshold(float)", [](ScriptComponentHandle<BloomEffect> &eHandle, float v) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BloomEffect &e = *ePtr; auto p = e.GetParams(); p.threshold = v; e.SetParams(p); })
        .method("float GetSoftKnee() const", [](const ScriptComponentHandle<BloomEffect> &eHandle) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BloomEffect &e = *ePtr; return e.GetParams().softKnee; })
        .method("void SetSoftKnee(float)", [](ScriptComponentHandle<BloomEffect> &eHandle, float v) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BloomEffect &e = *ePtr; auto p = e.GetParams(); p.softKnee = v; e.SetParams(p); })
        .method("float GetIntensity() const", [](const ScriptComponentHandle<BloomEffect> &eHandle) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BloomEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<BloomEffect> &eHandle, float v) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BloomEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetBlurRadius() const", [](const ScriptComponentHandle<BloomEffect> &eHandle) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BloomEffect &e = *ePtr; return e.GetParams().blurRadius; })
        .method("void SetBlurRadius(float)", [](ScriptComponentHandle<BloomEffect> &eHandle, float v) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BloomEffect &e = *ePtr; auto p = e.GetParams(); p.blurRadius = v; e.SetParams(p); })
        .method("uint GetIterations() const", [](const ScriptComponentHandle<BloomEffect> &eHandle) -> uint32_t {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const BloomEffect &e = *ePtr; return e.GetParams().iterations; })
        .method("void SetIterations(uint)", [](ScriptComponentHandle<BloomEffect> &eHandle, uint32_t v) {
            BloomEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BloomEffect &e = *ePtr; auto p = e.GetParams(); p.iterations = v; e.SetParams(p); });

    RegisterComponentType<BoxFilterEffect>(engine, "BoxFilterEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<BoxFilterEffect> &eHandle) {
            BoxFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BoxFilterEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<BoxFilterEffect> &eHandle, float v) {
            BoxFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BoxFilterEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("void SetHalfSize(int, int)", [](ScriptComponentHandle<BoxFilterEffect> &eHandle, int x, int y) {
            BoxFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BoxFilterEffect &e = *ePtr;
            auto p = e.GetParams(); p.halfSize[0] = x; p.halfSize[1] = y; e.SetParams(p);
        })
        .method("int GetHalfSizeX() const", [](const ScriptComponentHandle<BoxFilterEffect> &eHandle) {
            BoxFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const BoxFilterEffect &e = *ePtr; return e.GetParams().halfSize[0]; })
        .method("int GetHalfSizeY() const", [](const ScriptComponentHandle<BoxFilterEffect> &eHandle) {
            BoxFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const BoxFilterEffect &e = *ePtr; return e.GetParams().halfSize[1]; });

    RegisterComponentType<ChromaticAberrationEffect>(engine, "ChromaticAberrationEffect")
        .method("void SetDirection(const Vector2 &in)", [](ScriptComponentHandle<ChromaticAberrationEffect> &eHandle, const Vector2 &dir) {
            ChromaticAberrationEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ChromaticAberrationEffect &e = *ePtr;
            auto p = e.GetParams(); p.directionX = dir.x; p.directionY = dir.y; e.SetParams(p);
        })
        .method("Vector2 GetDirection() const", [](const ScriptComponentHandle<ChromaticAberrationEffect> &eHandle) -> Vector2 {
            ChromaticAberrationEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const ChromaticAberrationEffect &e = *ePtr;
            const auto &p = e.GetParams(); return Vector2(p.directionX, p.directionY);
        })
        .method("float GetStrength() const", [](const ScriptComponentHandle<ChromaticAberrationEffect> &eHandle) {
            ChromaticAberrationEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ChromaticAberrationEffect &e = *ePtr; return e.GetParams().strength; })
        .method("void SetStrength(float)", [](ScriptComponentHandle<ChromaticAberrationEffect> &eHandle, float v) {
            ChromaticAberrationEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ChromaticAberrationEffect &e = *ePtr; auto p = e.GetParams(); p.strength = v; e.SetParams(p); });

    RegisterComponentType<ColorAdjustEffect>(engine, "ColorAdjustEffect")
        .method("float GetBrightness() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ColorAdjustEffect &e = *ePtr; return e.GetParams().brightness; })
        .method("void SetBrightness(float)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, float v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr; auto p = e.GetParams(); p.brightness = v; e.SetParams(p); })
        .method("float GetContrast() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ColorAdjustEffect &e = *ePtr; return e.GetParams().contrast; })
        .method("void SetContrast(float)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, float v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr; auto p = e.GetParams(); p.contrast = v; e.SetParams(p); })
        .method("float GetSaturation() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ColorAdjustEffect &e = *ePtr; return e.GetParams().saturation; })
        .method("void SetSaturation(float)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, float v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr; auto p = e.GetParams(); p.saturation = v; e.SetParams(p); })
        .method("float GetTemperature() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ColorAdjustEffect &e = *ePtr; return e.GetParams().temperature; })
        .method("void SetTemperature(float)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, float v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr; auto p = e.GetParams(); p.temperature = v; e.SetParams(p); })
        .method("Vector3 GetColorBalance() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) -> Vector3 {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector3>(); }
            const ColorAdjustEffect &e = *ePtr;
            const auto &p = e.GetParams(); return Vector3(p.colorBalance[0], p.colorBalance[1], p.colorBalance[2]);
        })
        .method("void SetColorBalance(const Vector3 &in)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, const Vector3 &v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr;
            auto p = e.GetParams(); p.colorBalance[0] = v.x; p.colorBalance[1] = v.y; p.colorBalance[2] = v.z; e.SetParams(p);
        })
        .method("int GetPosterizeLevels() const", [](const ScriptComponentHandle<ColorAdjustEffect> &eHandle) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ColorAdjustEffect &e = *ePtr; return e.GetParams().posterizeLevels; })
        .method("void SetPosterizeLevels(int)", [](ScriptComponentHandle<ColorAdjustEffect> &eHandle, int v) {
            ColorAdjustEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ColorAdjustEffect &e = *ePtr; auto p = e.GetParams(); p.posterizeLevels = v; e.SetParams(p); });

    RegisterComponentType<BarrelDistortionEffect>(engine, "BarrelDistortionEffect")
        .method("float GetStrength() const", [](const ScriptComponentHandle<BarrelDistortionEffect> &eHandle) {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BarrelDistortionEffect &e = *ePtr; return e.GetParams().strength; })
        .method("void SetStrength(float)", [](ScriptComponentHandle<BarrelDistortionEffect> &eHandle, float v) {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BarrelDistortionEffect &e = *ePtr; auto p = e.GetParams(); p.strength = v; e.SetParams(p); })
        .method("float GetZoom() const", [](const ScriptComponentHandle<BarrelDistortionEffect> &eHandle) {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BarrelDistortionEffect &e = *ePtr; return e.GetParams().zoom; })
        .method("void SetZoom(float)", [](ScriptComponentHandle<BarrelDistortionEffect> &eHandle, float v) {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BarrelDistortionEffect &e = *ePtr; auto p = e.GetParams(); p.zoom = v; e.SetParams(p); })
        .method("Vector4 GetEdgeColor() const", [](const ScriptComponentHandle<BarrelDistortionEffect> &eHandle) -> Vector4 {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector4>(); }
            const BarrelDistortionEffect &e = *ePtr; return e.GetParams().edgeColor;
        })
        .method("void SetEdgeColor(const Vector4 &in)", [](ScriptComponentHandle<BarrelDistortionEffect> &eHandle, const Vector4 &v) {
            BarrelDistortionEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            BarrelDistortionEffect &e = *ePtr; auto p = e.GetParams(); p.edgeColor = v; e.SetParams(p);
        });

    RegisterComponentType<PaletteQuantizeEffect>(engine, "PaletteQuantizeEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<PaletteQuantizeEffect> &eHandle) {
            PaletteQuantizeEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const PaletteQuantizeEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<PaletteQuantizeEffect> &eHandle, float v) {
            PaletteQuantizeEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            PaletteQuantizeEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetDitherAmount() const", [](const ScriptComponentHandle<PaletteQuantizeEffect> &eHandle) {
            PaletteQuantizeEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const PaletteQuantizeEffect &e = *ePtr; return e.GetParams().ditherAmount; })
        .method("void SetDitherAmount(float)", [](ScriptComponentHandle<PaletteQuantizeEffect> &eHandle, float v) {
            PaletteQuantizeEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            PaletteQuantizeEffect &e = *ePtr; auto p = e.GetParams(); p.ditherAmount = v; e.SetParams(p); });

    RegisterComponentType<ScanlineEffect>(engine, "ScanlineEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<ScanlineEffect> &eHandle) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ScanlineEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<ScanlineEffect> &eHandle, float v) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ScanlineEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetLineSpacing() const", [](const ScriptComponentHandle<ScanlineEffect> &eHandle) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ScanlineEffect &e = *ePtr; return e.GetParams().lineSpacing; })
        .method("void SetLineSpacing(float)", [](ScriptComponentHandle<ScanlineEffect> &eHandle, float v) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ScanlineEffect &e = *ePtr; auto p = e.GetParams(); p.lineSpacing = v; e.SetParams(p); })
        .method("float GetThickness() const", [](const ScriptComponentHandle<ScanlineEffect> &eHandle) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ScanlineEffect &e = *ePtr; return e.GetParams().thickness; })
        .method("void SetThickness(float)", [](ScriptComponentHandle<ScanlineEffect> &eHandle, float v) {
            ScanlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ScanlineEffect &e = *ePtr; auto p = e.GetParams(); p.thickness = v; e.SetParams(p); });

    RegisterComponentType<DepthOfFieldEffect>(engine, "DepthOfFieldEffect")
        .method("float GetFocusDistance() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().focusDistance; })
        .method("void SetFocusDistance(float)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, float v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.focusDistance = v; e.SetParams(p); })
        .method("float GetFocusRange() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().focusRange; })
        .method("void SetFocusRange(float)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, float v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.focusRange = v; e.SetParams(p); })
        .method("float GetNearBlurDistance() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().nearBlurDistance; })
        .method("void SetNearBlurDistance(float)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, float v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.nearBlurDistance = v; e.SetParams(p); })
        .method("float GetFarBlurDistance() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().farBlurDistance; })
        .method("void SetFarBlurDistance(float)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, float v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.farBlurDistance = v; e.SetParams(p); })
        .method("float GetMaxBlurRadiusPixels() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().maxBlurRadiusPixels; })
        .method("void SetMaxBlurRadiusPixels(float)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, float v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.maxBlurRadiusPixels = v; e.SetParams(p); })
        .method("uint GetSampleCount() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) -> uint32_t {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().sampleCount; })
        .method("void SetSampleCount(uint)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, uint32_t v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.sampleCount = v; e.SetParams(p); })
        .method("int GetDilateRadius() const", [](const ScriptComponentHandle<DepthOfFieldEffect> &eHandle) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const DepthOfFieldEffect &e = *ePtr; return e.GetParams().dilateRadius; })
        .method("void SetDilateRadius(int)", [](ScriptComponentHandle<DepthOfFieldEffect> &eHandle, int v) {
            DepthOfFieldEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DepthOfFieldEffect &e = *ePtr; auto p = e.GetParams(); p.dilateRadius = v; e.SetParams(p); });

    RegisterComponentType<DissolveEffect>(engine, "DissolveEffect")
        .method("float GetMaskThreshold() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DissolveEffect &e = *ePtr; return e.GetParams().maskThreshold; })
        .method("void SetMaskThreshold(float)", [](ScriptComponentHandle<DissolveEffect> &eHandle, float v) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr; auto p = e.GetParams(); p.maskThreshold = v; e.SetParams(p); })
        .method("float GetEdgeThickness() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DissolveEffect &e = *ePtr; return e.GetParams().edgeThickness; })
        .method("void SetEdgeThickness(float)", [](ScriptComponentHandle<DissolveEffect> &eHandle, float v) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr; auto p = e.GetParams(); p.edgeThickness = v; e.SetParams(p); })
        .method("string GetBaseTexturePath() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) -> std::string {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const DissolveEffect &e = *ePtr;
            return TextureManager::GetTextureAssetPath(e.GetParams().baseTexture);
        })
        .method("void SetBaseTexturePath(const string &in)", [](ScriptComponentHandle<DissolveEffect> &eHandle, const std::string &path) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr;
            auto p = e.GetParams();
            p.baseTexture = path.empty() ? TextureManager::kInvalidHandle : TextureManager::GetTextureFromAssetPath(path);
            e.SetParams(p);
        })
        .method("string GetMaskTexturePath() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) -> std::string {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const DissolveEffect &e = *ePtr;
            return TextureManager::GetTextureAssetPath(e.GetParams().maskTexture);
        })
        .method("void SetMaskTexturePath(const string &in)", [](ScriptComponentHandle<DissolveEffect> &eHandle, const std::string &path) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr;
            auto p = e.GetParams();
            p.maskTexture = path.empty() ? TextureManager::kInvalidHandle : TextureManager::GetTextureFromAssetPath(path);
            e.SetParams(p);
        })
        .method("Vector4 GetBaseTextureColor() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) -> Vector4 {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector4>(); }
            const DissolveEffect &e = *ePtr;
            const auto &c = e.GetParams().baseTextureColor; return Vector4(c[0], c[1], c[2], c[3]);
        })
        .method("void SetBaseTextureColor(const Vector4 &in)", [](ScriptComponentHandle<DissolveEffect> &eHandle, const Vector4 &c) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr;
            auto p = e.GetParams();
            p.baseTextureColor[0] = c.x; p.baseTextureColor[1] = c.y; p.baseTextureColor[2] = c.z; p.baseTextureColor[3] = c.w;
            e.SetParams(p);
        })
        .method("Vector4 GetEdgeColor() const", [](const ScriptComponentHandle<DissolveEffect> &eHandle) -> Vector4 {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector4>(); }
            const DissolveEffect &e = *ePtr;
            const auto &c = e.GetParams().edgeColor; return Vector4(c[0], c[1], c[2], c[3]);
        })
        .method("void SetEdgeColor(const Vector4 &in)", [](ScriptComponentHandle<DissolveEffect> &eHandle, const Vector4 &c) {
            DissolveEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DissolveEffect &e = *ePtr;
            auto p = e.GetParams();
            p.edgeColor[0] = c.x; p.edgeColor[1] = c.y; p.edgeColor[2] = c.z; p.edgeColor[3] = c.w;
            e.SetParams(p);
        });

    RegisterComponentType<DitherEffect>(engine, "DitherEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<DitherEffect> &eHandle) {
            DitherEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DitherEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<DitherEffect> &eHandle, float v) {
            DitherEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DitherEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("bool IsColorDither() const", [](const ScriptComponentHandle<DitherEffect> &eHandle) {
            DitherEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const DitherEffect &e = *ePtr; return e.GetParams().color; })
        .method("void SetColorDither(bool)", [](ScriptComponentHandle<DitherEffect> &eHandle, bool v) {
            DitherEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DitherEffect &e = *ePtr; auto p = e.GetParams(); p.color = v; e.SetParams(p); });

    RegisterComponentType<DotMatrixEffect>(engine, "DotMatrixEffect")
        .method("float GetDotSpacing() const", [](const ScriptComponentHandle<DotMatrixEffect> &eHandle) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DotMatrixEffect &e = *ePtr; return e.GetParams().dotSpacing; })
        .method("void SetDotSpacing(float)", [](ScriptComponentHandle<DotMatrixEffect> &eHandle, float v) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DotMatrixEffect &e = *ePtr; auto p = e.GetParams(); p.dotSpacing = v; e.SetParams(p); })
        .method("float GetDotRadius() const", [](const ScriptComponentHandle<DotMatrixEffect> &eHandle) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DotMatrixEffect &e = *ePtr; return e.GetParams().dotRadius; })
        .method("void SetDotRadius(float)", [](ScriptComponentHandle<DotMatrixEffect> &eHandle, float v) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DotMatrixEffect &e = *ePtr; auto p = e.GetParams(); p.dotRadius = v; e.SetParams(p); })
        .method("float GetThreshold() const", [](const ScriptComponentHandle<DotMatrixEffect> &eHandle) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DotMatrixEffect &e = *ePtr; return e.GetParams().threshold; })
        .method("void SetThreshold(float)", [](ScriptComponentHandle<DotMatrixEffect> &eHandle, float v) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DotMatrixEffect &e = *ePtr; auto p = e.GetParams(); p.threshold = v; e.SetParams(p); })
        .method("float GetIntensity() const", [](const ScriptComponentHandle<DotMatrixEffect> &eHandle) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const DotMatrixEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<DotMatrixEffect> &eHandle, float v) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DotMatrixEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("bool IsMonochrome() const", [](const ScriptComponentHandle<DotMatrixEffect> &eHandle) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const DotMatrixEffect &e = *ePtr; return e.GetParams().monochrome; })
        .method("void SetMonochrome(bool)", [](ScriptComponentHandle<DotMatrixEffect> &eHandle, bool v) {
            DotMatrixEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            DotMatrixEffect &e = *ePtr; auto p = e.GetParams(); p.monochrome = v; e.SetParams(p); });

    RegisterComponentType<FXAAEffect>(engine, "FXAAEffect")
        .method("float GetThreshold() const", [](const ScriptComponentHandle<FXAAEffect> &eHandle) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const FXAAEffect &e = *ePtr; return e.GetParams().threshold; })
        .method("void SetThreshold(float)", [](ScriptComponentHandle<FXAAEffect> &eHandle, float v) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            FXAAEffect &e = *ePtr; auto p = e.GetParams(); p.threshold = v; e.SetParams(p); })
        .method("float GetThresholdMin() const", [](const ScriptComponentHandle<FXAAEffect> &eHandle) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const FXAAEffect &e = *ePtr; return e.GetParams().thresholdMin; })
        .method("void SetThresholdMin(float)", [](ScriptComponentHandle<FXAAEffect> &eHandle, float v) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            FXAAEffect &e = *ePtr; auto p = e.GetParams(); p.thresholdMin = v; e.SetParams(p); })
        .method("float GetStrength() const", [](const ScriptComponentHandle<FXAAEffect> &eHandle) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const FXAAEffect &e = *ePtr; return e.GetParams().strength; })
        .method("void SetStrength(float)", [](ScriptComponentHandle<FXAAEffect> &eHandle, float v) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            FXAAEffect &e = *ePtr; auto p = e.GetParams(); p.strength = v; e.SetParams(p); })
        .method("float GetSubpixelBlend() const", [](const ScriptComponentHandle<FXAAEffect> &eHandle) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const FXAAEffect &e = *ePtr; return e.GetParams().subpixelBlend; })
        .method("void SetSubpixelBlend(float)", [](ScriptComponentHandle<FXAAEffect> &eHandle, float v) {
            FXAAEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            FXAAEffect &e = *ePtr; auto p = e.GetParams(); p.subpixelBlend = v; e.SetParams(p); });

    RegisterComponentType<GaussianFilterEffect>(engine, "GaussianFilterEffect")
        .method("int GetRadius() const", [](const ScriptComponentHandle<GaussianFilterEffect> &eHandle) {
            GaussianFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const GaussianFilterEffect &e = *ePtr; return e.GetParams().radius; })
        .method("void SetRadius(int)", [](ScriptComponentHandle<GaussianFilterEffect> &eHandle, int v) {
            GaussianFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GaussianFilterEffect &e = *ePtr; auto p = e.GetParams(); p.radius = v; e.SetParams(p); })
        .method("float GetSigma() const", [](const ScriptComponentHandle<GaussianFilterEffect> &eHandle) {
            GaussianFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GaussianFilterEffect &e = *ePtr; return e.GetParams().sigma; })
        .method("void SetSigma(float)", [](ScriptComponentHandle<GaussianFilterEffect> &eHandle, float v) {
            GaussianFilterEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GaussianFilterEffect &e = *ePtr; auto p = e.GetParams(); p.sigma = v; e.SetParams(p); });

    RegisterComponentType<GrayscaleEffect>(engine, "GrayscaleEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<GrayscaleEffect> &eHandle) {
            GrayscaleEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const GrayscaleEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<GrayscaleEffect> &eHandle, float v) {
            GrayscaleEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            GrayscaleEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); });

    RegisterComponentType<MotionBlurEffect>(engine, "MotionBlurEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<MotionBlurEffect> &eHandle) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const MotionBlurEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<MotionBlurEffect> &eHandle, float v) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            MotionBlurEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetVelocityScale() const", [](const ScriptComponentHandle<MotionBlurEffect> &eHandle) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const MotionBlurEffect &e = *ePtr; return e.GetParams().velocityScale; })
        .method("void SetVelocityScale(float)", [](ScriptComponentHandle<MotionBlurEffect> &eHandle, float v) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            MotionBlurEffect &e = *ePtr; auto p = e.GetParams(); p.velocityScale = v; e.SetParams(p); })
        .method("float GetMaxBlurPixels() const", [](const ScriptComponentHandle<MotionBlurEffect> &eHandle) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const MotionBlurEffect &e = *ePtr; return e.GetParams().maxBlurPixels; })
        .method("void SetMaxBlurPixels(float)", [](ScriptComponentHandle<MotionBlurEffect> &eHandle, float v) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            MotionBlurEffect &e = *ePtr; auto p = e.GetParams(); p.maxBlurPixels = v; e.SetParams(p); })
        .method("uint GetSamples() const", [](const ScriptComponentHandle<MotionBlurEffect> &eHandle) -> uint32_t {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MotionBlurEffect &e = *ePtr; return e.GetParams().samples; })
        .method("void SetSamples(uint)", [](ScriptComponentHandle<MotionBlurEffect> &eHandle, uint32_t v) {
            MotionBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            MotionBlurEffect &e = *ePtr; auto p = e.GetParams(); p.samples = v; e.SetParams(p); });

    RegisterComponentType<OutlineEffect>(engine, "OutlineEffect")
        .method("float GetThreshold() const", [](const ScriptComponentHandle<OutlineEffect> &eHandle) {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const OutlineEffect &e = *ePtr; return e.GetParams().threshold; })
        .method("void SetThreshold(float)", [](ScriptComponentHandle<OutlineEffect> &eHandle, float v) {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            OutlineEffect &e = *ePtr; auto p = e.GetParams(); p.threshold = v; e.SetParams(p); })
        .method("float GetThickness() const", [](const ScriptComponentHandle<OutlineEffect> &eHandle) {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const OutlineEffect &e = *ePtr; return e.GetParams().thickness; })
        .method("void SetThickness(float)", [](ScriptComponentHandle<OutlineEffect> &eHandle, float v) {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            OutlineEffect &e = *ePtr; auto p = e.GetParams(); p.thickness = v; e.SetParams(p); })
        .method("Vector4 GetColor() const", [](const ScriptComponentHandle<OutlineEffect> &eHandle) -> Vector4 {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector4>(); }
            const OutlineEffect &e = *ePtr;
            const auto &c = e.GetParams().color; return Vector4(c[0], c[1], c[2], c[3]);
        })
        .method("void SetColor(const Vector4 &in)", [](ScriptComponentHandle<OutlineEffect> &eHandle, const Vector4 &c) {
            OutlineEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            OutlineEffect &e = *ePtr;
            auto p = e.GetParams();
            p.color[0] = c.x; p.color[1] = c.y; p.color[2] = c.z; p.color[3] = c.w;
            e.SetParams(p);
        });

    RegisterComponentType<RadialBlurEffect>(engine, "RadialBlurEffect")
        .method("float GetIntensity() const", [](const ScriptComponentHandle<RadialBlurEffect> &eHandle) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const RadialBlurEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<RadialBlurEffect> &eHandle, float v) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            RadialBlurEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("int GetSampleCount() const", [](const ScriptComponentHandle<RadialBlurEffect> &eHandle) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const RadialBlurEffect &e = *ePtr; return e.GetParams().sampleCount; })
        .method("void SetSampleCount(int)", [](ScriptComponentHandle<RadialBlurEffect> &eHandle, int v) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            RadialBlurEffect &e = *ePtr; auto p = e.GetParams(); p.sampleCount = v; e.SetParams(p); })
        .method("Vector2 GetCenter() const", [](const ScriptComponentHandle<RadialBlurEffect> &eHandle) -> Vector2 {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const RadialBlurEffect &e = *ePtr;
            const auto &c = e.GetParams().radialCenter; return Vector2(c[0], c[1]);
        })
        .method("void SetCenter(const Vector2 &in)", [](ScriptComponentHandle<RadialBlurEffect> &eHandle, const Vector2 &c) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            RadialBlurEffect &e = *ePtr;
            auto p = e.GetParams(); p.radialCenter[0] = c.x; p.radialCenter[1] = c.y; e.SetParams(p);
        })
        .method("float GetStartRadius() const", [](const ScriptComponentHandle<RadialBlurEffect> &eHandle) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const RadialBlurEffect &e = *ePtr; return e.GetParams().startRadius; })
        .method("void SetStartRadius(float)", [](ScriptComponentHandle<RadialBlurEffect> &eHandle, float v) {
            RadialBlurEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            RadialBlurEffect &e = *ePtr; auto p = e.GetParams(); p.startRadius = v; e.SetParams(p); });

    RegisterComponentType<TemporalBlendEffect>(engine, "TemporalBlendEffect")
        .method("float GetHistoryWeight() const", [](const ScriptComponentHandle<TemporalBlendEffect> &eHandle) {
            TemporalBlendEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const TemporalBlendEffect &e = *ePtr; return e.GetParams().historyWeight; })
        .method("void SetHistoryWeight(float)", [](ScriptComponentHandle<TemporalBlendEffect> &eHandle, float v) {
            TemporalBlendEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            TemporalBlendEffect &e = *ePtr; auto p = e.GetParams(); p.historyWeight = v; e.SetParams(p); });

    RegisterComponentType<VignetteEffect>(engine, "VignetteEffect")
        .method("Vector2 GetCenter() const", [](const ScriptComponentHandle<VignetteEffect> &eHandle) -> Vector2 {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const VignetteEffect &e = *ePtr;
            const auto &c = e.GetParams().center; return Vector2(c[0], c[1]);
        })
        .method("void SetCenter(const Vector2 &in)", [](ScriptComponentHandle<VignetteEffect> &eHandle, const Vector2 &c) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            VignetteEffect &e = *ePtr;
            auto p = e.GetParams(); p.center[0] = c.x; p.center[1] = c.y; e.SetParams(p);
        })
        .method("Vector4 GetColor() const", [](const ScriptComponentHandle<VignetteEffect> &eHandle) -> Vector4 {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector4>(); }
            const VignetteEffect &e = *ePtr; return e.GetParams().color; })
        .method("void SetColor(const Vector4 &in)", [](ScriptComponentHandle<VignetteEffect> &eHandle, const Vector4 &c) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            VignetteEffect &e = *ePtr;
            auto p = e.GetParams(); p.color = c; e.SetParams(p);
        })
        .method("float GetIntensity() const", [](const ScriptComponentHandle<VignetteEffect> &eHandle) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const VignetteEffect &e = *ePtr; return e.GetParams().intensity; })
        .method("void SetIntensity(float)", [](ScriptComponentHandle<VignetteEffect> &eHandle, float v) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            VignetteEffect &e = *ePtr; auto p = e.GetParams(); p.intensity = v; e.SetParams(p); })
        .method("float GetInnerRadius() const", [](const ScriptComponentHandle<VignetteEffect> &eHandle) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const VignetteEffect &e = *ePtr; return e.GetParams().innerRadius; })
        .method("void SetInnerRadius(float)", [](ScriptComponentHandle<VignetteEffect> &eHandle, float v) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            VignetteEffect &e = *ePtr; auto p = e.GetParams(); p.innerRadius = v; e.SetParams(p); })
        .method("float GetSmoothness() const", [](const ScriptComponentHandle<VignetteEffect> &eHandle) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const VignetteEffect &e = *ePtr; return e.GetParams().smoothness; })
        .method("void SetSmoothness(float)", [](ScriptComponentHandle<VignetteEffect> &eHandle, float v) {
            VignetteEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            VignetteEffect &e = *ePtr; auto p = e.GetParams(); p.smoothness = v; e.SetParams(p); });

    RegisterComponentType<ScreenWideDitherBlendEffect>(engine, "ScreenWideDitherBlendEffect")
        .method("uint GetPassCount() const", [](const ScriptComponentHandle<ScreenWideDitherBlendEffect> &eHandle) -> uint32_t {
            ScreenWideDitherBlendEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const ScreenWideDitherBlendEffect &e = *ePtr; return e.GetPassCount(); })
        .method("void SetPassCount(uint)", [](ScriptComponentHandle<ScreenWideDitherBlendEffect> &eHandle, uint32_t count) {
            ScreenWideDitherBlendEffect *ePtr = eHandle.Resolve();
            if (!ePtr) { ThrowDestroyedObjectException(); return; }
            ScreenWideDitherBlendEffect &e = *ePtr; e.SetPassCount(count); });
}

} // namespace KashipanEngine::ScriptBindingsInternal
