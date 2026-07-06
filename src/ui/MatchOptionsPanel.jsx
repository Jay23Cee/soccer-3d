export default function MatchOptionsPanel({
  aiPaceMultiplier,
  aiPacePercent,
  ballScale,
  cameraOptions,
  cameraPovMode,
  cameraSelectionLocked,
  difficulty,
  difficultyOptions,
  inputModeOptions = [],
  inputModeOverride = "auto",
  movementMappingMode,
  movementMappingOptions,
  onChangeAiPaceMultiplier,
  onChangeBallScale,
  onChangeCameraPovMode,
  onChangeDifficulty,
  onChangeInputModeOverride,
  onChangeMobileControlSetting,
  onChangeMovementMappingMode,
  onChangeSoundEnabled,
  optionsExpanded,
  replayActive,
  selectedCameraLabel,
  showDebugToggle = false,
  showMobileSettings = false,
  soundEnabled,
  mobileControlSettings = null,
}) {
  const advancedOptionsContent = (
    <>
      <div className="options-panel-header">
        <strong>Advanced Options</strong>
        <span>Tune physics, audio, pace, and fallback selectors.</span>
      </div>

      <label className="slider-wrap">
        <span className="slider-row">
          <span>Ball Size</span>
          <strong className="slider-value">{ballScale.toFixed(2)}</strong>
        </span>
        <input
          type="range"
          min="0.5"
          max="2"
          step="0.1"
          value={ballScale}
          aria-label="Ball Size"
          onChange={(event) => onChangeBallScale(parseFloat(event.target.value))}
        />
      </label>

      <label className="slider-wrap">
        <span className="slider-row">
          <span>AI Pace</span>
          <strong className="slider-value">{aiPacePercent}%</strong>
        </span>
        <input
          type="range"
          min="0.6"
          max="1.15"
          step="0.05"
          value={aiPaceMultiplier}
          aria-label="AI Pace"
          onChange={(event) => onChangeAiPaceMultiplier(parseFloat(event.target.value))}
        />
      </label>

      <label className="slider-wrap audio-toggle-wrap">
        <span className="slider-row">
          <span>Start Sound</span>
          <strong className="slider-value">{soundEnabled ? "On" : "Off"}</strong>
        </span>
        <span className="toggle-copy">Play the kickoff sting when you launch a new match.</span>
        <span className="sound-toggle">
          <input
            type="checkbox"
            aria-label="Start Sound"
            checked={soundEnabled}
            onChange={(event) => onChangeSoundEnabled(event.target.checked)}
          />
          <span>{soundEnabled ? "Enabled" : "Muted"}</span>
        </span>
      </label>

      <label className="slider-wrap camera-pov-wrap">
        <span className="slider-row">
          <span>Difficulty</span>
          <strong className="slider-value">{difficulty}</strong>
        </span>
        <select
          className="camera-pov-select"
          aria-label="Difficulty"
          value={difficulty}
          onChange={(event) => onChangeDifficulty(event.target.value)}
        >
          <option value="easy">easy</option>
          <option value="normal">normal</option>
          <option value="hard">hard</option>
        </select>
      </label>

      <label className="slider-wrap camera-pov-wrap">
        <span className="slider-row">
          <span>Camera POV</span>
          <strong className="slider-value">{selectedCameraLabel}</strong>
        </span>
        <select
          className="camera-pov-select"
          aria-label="Camera POV"
          value={cameraPovMode}
          onChange={(event) => onChangeCameraPovMode(event.target.value)}
          disabled={cameraSelectionLocked}
        >
          {cameraOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="slider-wrap camera-pov-wrap">
        <span className="slider-row">
          <span>Movement Mapping</span>
          <strong className="slider-value">
            {movementMappingOptions.find((option) => option.value === movementMappingMode)?.label ||
              "Auto (Per Camera)"}
          </strong>
        </span>
        <select
          className="camera-pov-select"
          aria-label="Movement Mapping"
          value={movementMappingMode}
          onChange={(event) => onChangeMovementMappingMode(event.target.value)}
          disabled={replayActive}
        >
          {movementMappingOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {onChangeInputModeOverride && (
        <label className="slider-wrap camera-pov-wrap">
          <span className="slider-row">
            <span>Input Mode</span>
            <strong className="slider-value">
              {inputModeOptions.find((option) => option.value === inputModeOverride)?.label ||
                "Auto"}
            </strong>
          </span>
          <select
            className="camera-pov-select"
            aria-label="Input Mode"
            value={inputModeOverride}
            onChange={(event) => onChangeInputModeOverride(event.target.value)}
          >
            {inputModeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {showMobileSettings && mobileControlSettings && onChangeMobileControlSetting && (
        <>
          <div className="options-panel-header">
            <strong>Mobile Controls</strong>
            <span>Adjust layout, labels, and touch feedback.</span>
          </div>

          <label className="slider-wrap audio-toggle-wrap">
            <span className="slider-row">
              <span>Left-Handed Layout</span>
              <strong className="slider-value">
                {mobileControlSettings.leftHandedMode ? "On" : "Off"}
              </strong>
            </span>
            <span className="sound-toggle">
              <input
                type="checkbox"
                aria-label="Left-Handed Layout"
                checked={mobileControlSettings.leftHandedMode}
                onChange={(event) =>
                  onChangeMobileControlSetting("leftHandedMode", event.target.checked)
                }
              />
              <span>{mobileControlSettings.leftHandedMode ? "Enabled" : "Disabled"}</span>
            </span>
          </label>

          <label className="slider-wrap camera-pov-wrap">
            <span className="slider-row">
              <span>Control Size</span>
              <strong className="slider-value">{mobileControlSettings.controlSize}</strong>
            </span>
            <select
              className="camera-pov-select"
              aria-label="Control Size"
              value={mobileControlSettings.controlSize}
              onChange={(event) =>
                onChangeMobileControlSetting("controlSize", event.target.value)
              }
            >
              <option value="small">small</option>
              <option value="medium">medium</option>
              <option value="large">large</option>
            </select>
          </label>

          <label className="slider-wrap camera-pov-wrap">
            <span className="slider-row">
              <span>Control Opacity</span>
              <strong className="slider-value">{mobileControlSettings.controlOpacity}</strong>
            </span>
            <select
              className="camera-pov-select"
              aria-label="Control Opacity"
              value={mobileControlSettings.controlOpacity}
              onChange={(event) =>
                onChangeMobileControlSetting("controlOpacity", event.target.value)
              }
            >
              <option value="low">low</option>
              <option value="medium">medium</option>
              <option value="high">high</option>
            </select>
          </label>

          <label className="slider-wrap camera-pov-wrap">
            <span className="slider-row">
              <span>Joystick Mode</span>
              <strong className="slider-value">{mobileControlSettings.joystickMode}</strong>
            </span>
            <select
              className="camera-pov-select"
              aria-label="Joystick Mode"
              value={mobileControlSettings.joystickMode}
              onChange={(event) =>
                onChangeMobileControlSetting("joystickMode", event.target.value)
              }
            >
              <option value="fixed">fixed</option>
              <option value="floating">floating</option>
            </select>
          </label>

          <label className="slider-wrap audio-toggle-wrap">
            <span className="slider-row">
              <span>Control Labels</span>
              <strong className="slider-value">
                {mobileControlSettings.showLabels ? "On" : "Off"}
              </strong>
            </span>
            <span className="sound-toggle">
              <input
                type="checkbox"
                aria-label="Control Labels"
                checked={mobileControlSettings.showLabels}
                onChange={(event) =>
                  onChangeMobileControlSetting("showLabels", event.target.checked)
                }
              />
              <span>{mobileControlSettings.showLabels ? "Visible" : "Hidden"}</span>
            </span>
          </label>

          <label className="slider-wrap audio-toggle-wrap">
            <span className="slider-row">
              <span>Vibration Feedback</span>
              <strong className="slider-value">
                {mobileControlSettings.vibrationEnabled ? "On" : "Off"}
              </strong>
            </span>
            <span className="sound-toggle">
              <input
                type="checkbox"
                aria-label="Vibration Feedback"
                checked={mobileControlSettings.vibrationEnabled}
                onChange={(event) =>
                  onChangeMobileControlSetting("vibrationEnabled", event.target.checked)
                }
              />
              <span>{mobileControlSettings.vibrationEnabled ? "Enabled" : "Disabled"}</span>
            </span>
          </label>

          {showDebugToggle && (
            <label className="slider-wrap audio-toggle-wrap">
              <span className="slider-row">
                <span>Debug Overlay</span>
                <strong className="slider-value">
                  {mobileControlSettings.showDebugOverlay ? "On" : "Off"}
                </strong>
              </span>
              <span className="sound-toggle">
                <input
                  type="checkbox"
                  aria-label="Debug Overlay"
                  checked={mobileControlSettings.showDebugOverlay}
                  onChange={(event) =>
                    onChangeMobileControlSetting("showDebugOverlay", event.target.checked)
                  }
                />
                <span>{mobileControlSettings.showDebugOverlay ? "Visible" : "Hidden"}</span>
              </span>
            </label>
          )}
        </>
      )}
    </>
  );

  if (!optionsExpanded) {
    return (
      <div className="options-panel" data-testid="options-panel">
        {advancedOptionsContent}
      </div>
    );
  }

  return (
    <div className="options-panel" data-testid="options-panel">
      <section className="selection-section is-compact">
        <div className="selection-heading">
          <strong>Difficulty</strong>
        </div>
        <div className="selection-grid selection-grid-three">
          {difficultyOptions.map((option) => (
            <button
              key={option.value}
              className={`selection-card${difficulty === option.value ? " is-active" : ""}`}
              onClick={() => onChangeDifficulty(option.value)}
              type="button"
              aria-pressed={difficulty === option.value}
            >
              <span className="selection-card-label">{option.label}</span>
              <small>{option.detail}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="selection-section is-compact">
        <div className="selection-heading">
          <strong>Camera POV</strong>
          <span>{selectedCameraLabel}</span>
        </div>
        <div className="selection-grid selection-grid-camera">
          {cameraOptions.map((option) => (
            <button
              key={option.value}
              className={`selection-card selection-card-compact${
                cameraPovMode === option.value ? " is-active" : ""
              }`}
              onClick={() => onChangeCameraPovMode(option.value)}
              type="button"
              aria-pressed={cameraPovMode === option.value}
              disabled={cameraSelectionLocked}
            >
              <span className="selection-card-label">{option.label}</span>
            </button>
          ))}
        </div>
      </section>

      {advancedOptionsContent}
    </div>
  );
}
