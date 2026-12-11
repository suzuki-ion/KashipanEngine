#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Objects/Components/AudioListener.h"
#include "Objects/Components/AudioSource.h"
#include "Objects/Components/GifSource.h"
#include "Objects/Components/TextureSource.h"
#include "Objects/Components/VideoSource.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief 音声・動画・GIF・テクスチャソース系のコンポーネントを登録する
void RegisterAudioComponentTypes(asIScriptEngine *engine) {
    RegisterComponentType<AudioSource>(engine, "AudioSource")
        .method("uint Play()", SafeCall<&AudioSource::Play>())
        .method("void Stop()", SafeCall<&AudioSource::Stop>())
        .method("bool Pause()", SafeCall<&AudioSource::Pause>())
        .method("bool Resume()", SafeCall<&AudioSource::Resume>())
        .method("bool IsPlaying() const", SafeCall<&AudioSource::IsPlaying>())
        .method("bool IsPaused() const", SafeCall<&AudioSource::IsPaused>())
        .method("void SetSoundName(const string &in)", SafeCall<&AudioSource::SetSoundName>())
        .method("const string &GetSoundName() const", SafeCall<&AudioSource::GetSoundName>())
        .method("void SetCategory(const string &in)", SafeCall<&AudioSource::SetCategory>())
        .method("const string &GetCategory() const", SafeCall<&AudioSource::GetCategory>())
        .method("void SetVolume(float)", SafeCall<&AudioSource::SetVolume>())
        .method("float GetVolume() const", SafeCall<&AudioSource::GetVolume>())
        .method("void SetPitch(float)", SafeCall<&AudioSource::SetPitch>())
        .method("float GetPitch() const", SafeCall<&AudioSource::GetPitch>())
        .method("void SetLoop(bool)", SafeCall<&AudioSource::SetLoop>())
        .method("bool GetLoop() const", SafeCall<&AudioSource::GetLoop>())
        .method("void SetPlayOnAwake(bool)", SafeCall<&AudioSource::SetPlayOnAwake>())
        .method("bool GetPlayOnAwake() const", SafeCall<&AudioSource::GetPlayOnAwake>())
        .method("void AttachExternalPlayHandle(uint)", SafeCall<&AudioSource::AttachExternalPlayHandle>());

    RegisterComponentType<AudioListener>(engine, "AudioListener")
        .method("void SetUsed(bool)", SafeCall<&AudioListener::SetUsed>())
        .method("bool GetUsed() const", SafeCall<&AudioListener::GetUsed>())
        .method("Vector3 GetWorldPosition() const", SafeCall<&AudioListener::GetWorldPosition>());

    RegisterComponentType<GifSource>(engine, "GifSource")
        .method("bool Play()", SafeCall<&GifSource::Play>())
        .method("void Stop()", SafeCall<&GifSource::Stop>())
        .method("bool Pause()", SafeCall<&GifSource::Pause>())
        .method("bool Resume()", SafeCall<&GifSource::Resume>())
        .method("bool IsPlaying() const", SafeCall<&GifSource::IsPlaying>())
        .method("bool IsPaused() const", SafeCall<&GifSource::IsPaused>())
        .method("void SetGifAssetPath(const string &in)", SafeCall<&GifSource::SetGifAssetPath>())
        .method("const string &GetGifAssetPath() const", SafeCall<&GifSource::GetGifAssetPath>())
        .method("void SetLoop(bool)", SafeCall<&GifSource::SetLoop>())
        .method("bool GetLoop() const", SafeCall<&GifSource::GetLoop>())
        .method("void SetPlayOnAwake(bool)", SafeCall<&GifSource::SetPlayOnAwake>())
        .method("bool GetPlayOnAwake() const", SafeCall<&GifSource::GetPlayOnAwake>());

    RegisterComponentType<VideoSource>(engine, "VideoSource")
        .method("bool Play()", SafeCall<&VideoSource::Play>())
        .method("void Stop()", SafeCall<&VideoSource::Stop>())
        .method("bool Pause()", SafeCall<&VideoSource::Pause>())
        .method("bool Resume()", SafeCall<&VideoSource::Resume>())
        .method("bool IsPlaying() const", SafeCall<&VideoSource::IsPlaying>())
        .method("bool IsPaused() const", SafeCall<&VideoSource::IsPaused>())
        .method("void SetVideoAssetPath(const string &in)", SafeCall<&VideoSource::SetVideoAssetPath>())
        .method("const string &GetVideoAssetPath() const", SafeCall<&VideoSource::GetVideoAssetPath>())
        .method("void SetLoop(bool)", SafeCall<&VideoSource::SetLoop>())
        .method("bool GetLoop() const", SafeCall<&VideoSource::GetLoop>())
        .method("void SetVolume(float)", SafeCall<&VideoSource::SetVolume>())
        .method("float GetVolume() const", SafeCall<&VideoSource::GetVolume>())
        .method("void SetPlayOnAwake(bool)", SafeCall<&VideoSource::SetPlayOnAwake>())
        .method("bool GetPlayOnAwake() const", SafeCall<&VideoSource::GetPlayOnAwake>())
        .method("void SetRouteAudioToAudioSource(bool)", SafeCall<&VideoSource::SetRouteAudioToAudioSource>())
        .method("bool GetRouteAudioToAudioSource() const", SafeCall<&VideoSource::GetRouteAudioToAudioSource>());

    RegisterComponentType<TextureSource>(engine, "TextureSource")
        .method("void SetTextureAssetPath(const string &in)", SafeCall<&TextureSource::SetTextureAssetPath>())
        .method("const string &GetTextureAssetPath() const", SafeCall<&TextureSource::GetTextureAssetPath>());
}

} // namespace KashipanEngine::ScriptBindingsInternal
