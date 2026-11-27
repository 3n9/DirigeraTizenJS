import { capitalize } from '../rows.js';

export function TabBar({ tabs, selected, focused, onSelect }) {
    return (
        <nav id="tabs" aria-label="Main menu">
            {tabs.map((name, index) => {
                const isSelected = index === selected;
                const className = 'tab' + (isSelected ? ' selected' : '') + (isSelected && focused ? ' focused' : '');
                return (
                    <button type="button" key={name} class={className} onClick={() => onSelect(index)}>
                        {capitalize(name)}
                    </button>
                );
            })}
        </nav>
    );
}
