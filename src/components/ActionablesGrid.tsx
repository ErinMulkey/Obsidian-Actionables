import {
    Actionable
} from '../actionablesService';

function ActionablesGridName({ actionable }: { actionable: Actionable }) {
    return (
        <div class='actionables-grid-tile actionables-grid-name-container'>
            <div>{actionable.name}</div>
            <div class='actionables-grid-frequency-description'>{`Every ${actionable.frequency} ${actionable.frequency === 1 ? 'day' : 'days'}`}</div>
        </div>
    );
}

function ActionablesGridDoButton({ actionable }: { actionable: Actionable }) {
    const colour = actionable.urgency.colour;

    return (
        <button
            class='actionables-grid-do-button actionables-grid-tile'
            style={`background-color: rgb(${colour.red}, ${colour.green}, ${colour.blue});`}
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