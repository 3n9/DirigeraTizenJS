import Themes from '../../themes.js';
import { useKeepInView } from '../useKeepInView.js';
import { ThemeGallery } from './ThemeGallery.jsx';

// An option with its state drawn as a segmented choice or an on/off switch.
function OptionRow({ node, focused, onClick, onSelect }) {
    const element = useKeepInView(focused);
    return (
        <div ref={element} class={'option-row' + (focused ? ' focused' : '')} role="button" onClick={onClick}>
            <span class="option-title">{node.title}</span>
            {node.choices ? (
                <span class="segmented">
                    {node.choices.map(choice => (
                        <span
                            key={choice.label}
                            class={choice.active ? 'active' : ''}
                            onClick={
                                onSelect &&
                                (event => {
                                    event.stopPropagation();
                                    onSelect(choice.value);
                                })
                            }
                        >
                            {choice.label}
                        </span>
                    ))}
                </span>
            ) : (
                <span class={'switch' + (node.toggle ? ' on' : '')}>
                    <span class="switch-label">{node.toggle ? 'On' : 'Off'}</span>
                    <span class="knob" />
                </span>
            )}
        </div>
    );
}

// One of a set of choices (a wallpaper mode), with what it does and whether it is in use.
function ChoiceRow({ node, focused, onClick }) {
    const element = useKeepInView(focused);
    return (
        <div
            ref={element}
            class={'option-row choice-row' + (focused ? ' focused' : '') + (node.selected ? ' selected' : '')}
            role="button"
            aria-pressed={node.selected ? 'true' : 'false'}
            onClick={onClick}
        >
            <span class="choice-text">
                <span class="option-title">{node.title}</span>
                <span class="choice-detail">{node.detail}</span>
            </span>
            <span class="choice-mark">{node.selected ? 'In use' : ''}</span>
        </div>
    );
}

export function SettingsPanel({ state, section, tree, focusedNode, onClickNode }) {
    if (section === 'wallpaper') {
        return (
            <>
                <h2>Wallpaper</h2>
                <p class="muted">
                    All scenes follow local weather and daylight. Intensity adjusts motion and lighting.
                </p>
                <div class="options wallpaper-options">
                    {tree.map((node, index) =>
                        node.wallpaperIntensity ? (
                            <OptionRow
                                key={node.key}
                                node={node}
                                focused={index === focusedNode}
                                onClick={() => onClickNode(node, index)}
                                onSelect={value => onClickNode({ ...node, wallpaperIntensity: value }, index)}
                            />
                        ) : (
                            <ChoiceRow
                                key={node.key}
                                node={node}
                                focused={index === focusedNode}
                                onClick={() => onClickNode(node, index)}
                            />
                        )
                    )}
                </div>
            </>
        );
    }
    if (section === 'clock') {
        return (
            <>
                <h2>Clock</h2>
                <p class="muted">OK changes the focused option.</p>
                <div class="options">
                    {tree.map((node, index) => (
                        <OptionRow
                            key={node.key}
                            node={node}
                            focused={index === focusedNode}
                            onClick={() => onClickNode(node, index)}
                        />
                    ))}
                </div>
            </>
        );
    }
    return (
        <>
            <h2>Theme</h2>
            <p class="status">Current: {Themes.fullLabel(state.settings.theme)}</p>
            <ThemeGallery cards={tree} focusedIndex={focusedNode} onClickNode={onClickNode} />
        </>
    );
}
