```mermaid
classDiagram
    direction TB
    class Scene {
        -string name_
        +GetName() string
        +IsPlaying() bool
        +IsPaused() bool
    }
    class ISceneComponent {
        <<abstract>>
        -bool isActive_
        +IsActive() bool
        +SetActive(bool active) void
        +Clone() unique_ptr~ISceneComponent~*
        #Update() void
    }
    class SceneAudioPlayer {
        -vector~AudioSource*~ sources_
        +RegisterSource(AudioSource* source) void
        #Update() void
    }
    class KeyframeAnimator {
        +HasTimeline(const string& timelineName) bool
        +Update() void
    }
    Scene "0..1" *-- "0..*" ISceneComponent : components_
    ISceneComponent <|-- SceneAudioPlayer
    ISceneComponent <|-- KeyframeAnimator
```
