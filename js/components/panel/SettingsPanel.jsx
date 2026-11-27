import Themes from '../../themes.js';
import { useKeepInView } from '../useKeepInView.js';
import { ThemeGallery } from './ThemeGallery.jsx';

// An option with its state drawn as a control: a two-way choice or an on/off switch.
function OptionRow({ node, focused, onClick }) {
    const element = useKeepInView(focused);
    return (
        <div ref={element} class={'option-row' + (focused ? ' focused' : '')} role="button" onClick={onClick}>
            <span class="option-title">{node.title}</span>
            {node.choices ? (
                <span class="segmented">
                    {node.choices.map(choice => (
                        <span key={choice.label} class={choice.active ? 'active' : ''}>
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

export function SettingsPanel({ state, section, tree, focusedNode, onClickNode }) {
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
