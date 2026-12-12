import { TargetedMouseEvent } from 'preact';
import {
    Actionable
} from '../actionablesService';

function ActionablesGridName({ actionable }: { actionable: Actionable }) {
    return (
        <div class='actionables-grid-tile actionables-grid-name-container'>
            <a onClick={(clickEvent: TargetedMouseEvent<HTMLAnchorElement>) => actionable.openFile(clickEvent)}>{actionable.name}</a>
            {
                (actionable.frequency === null)
                && <div class='actionables-grid-quiet-text'>Frequency not set.</div>
            }
            <div class='actionables-grid-quiet-text'>
                {
                    (actionable.elapsedDays === null) ? "Not done before."
                    : (actionable.frequency === null) ? `${actionable.elapsedDays} days passed`
                    : `${actionable.elapsedDays} / ${actionable.frequency} days passed`
                }
            </div>
        </div>
    );
}

function ActionablesGridDoButton({ actionable }: { actionable: Actionable }) {
    const { red, green, blue } = actionable.urgency.colour;
    const textColour = ((0.299 * red + 0.587 * green + 0.114 * blue) > 186) ? 'black' : 'white';

    return (
        <button
            class='actionables-grid-do-button actionables-grid-tile'
            style={`background-color: rgb(${red}, ${green}, ${blue}); color: ${textColour};`}
            onClick={() => actionable.action()}
        >{actionable.urgency.toString()}</button>
    );
}

export function ActionablesGrid({ actionables }: { actionables: Actionable[] }) {
    actionables.sort((actionableA, actionableB) => Actionable.compare(actionableA, actionableB, 'descending'));

    return (
        <div id='actionables-grid'>
            {actionables.map(actionable => ([
                <ActionablesGridName actionable={actionable}/>,
                <ActionablesGridDoButton actionable={actionable}/>
            ])).flat()}
        </div>
    );
}