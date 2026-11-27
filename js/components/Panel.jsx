import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { SettingsPanel } from './panel/SettingsPanel.jsx';
import { DirigeraPanel } from './panel/DirigeraPanel.jsx';
import { DiagnosticsPanel } from './panel/DiagnosticsPanel.jsx';

function PanelContent({ page, state, settingsSection, tree, focusedNode, onClickNode }) {
    if (page === 'settings')
        return (
            <SettingsPanel
                state={state}
                section={settingsSection}
                tree={tree}
                focusedNode={focusedNode}
                onClickNode={onClickNode}
            />
        );
    if (page === 'dirigera')
        return <DirigeraPanel state={state} tree={tree} focusedNode={focusedNode} onClickNode={onClickNode} />;
    return <DiagnosticsPanel state={state} />;
}

// The right-hand details pane. It scrolls on its own (Right focuses it, Up/Down scroll),
// and starts at the top again whenever the page changes.
export function Panel({ page, state, settingsSection, focused, panelRef, onClick, tree, focusedNode, onClickNode }) {
    // Only on a page change: a new panel starts at the top anyway, and resetting it then would
    // undo a focused item that has just scrolled itself into view (the theme gallery opening on
    // a theme near the bottom).
    const shownPage = useRef(page);
    useLayoutEffect(() => {
        if (shownPage.current === page) return;
        shownPage.current = page;
        if (panelRef.current) panelRef.current.scrollTop = 0;
    }, [page, panelRef]);
    useEffect(() => {
        // on narrow screens the panel sits below the choices
        if (focused && panelRef.current && panelRef.current.scrollIntoView) panelRef.current.scrollIntoView(false);
    }, [focused, panelRef]);
    return (
        <section ref={panelRef} id="panel" class={'panel' + (focused ? ' focused' : '')} onClick={onClick}>
            <PanelContent
                page={page}
                state={state}
                settingsSection={settingsSection}
                tree={tree}
                focusedNode={focused ? focusedNode : -1}
                onClickNode={onClickNode}
            />
        </section>
    );
}
