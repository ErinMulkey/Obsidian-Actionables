import { App, Keymap, TFile } from "obsidian";
import { TargetedMouseEvent } from "preact";

export class Urgency {
    // The point at which the heat colour corresponding to an urgency transitions through its midpoint colour.
    // Measured as a proportion of the desired frequency of any actionable.
    private static readonly colourTransitionPoint = 0.75;

    // Colour codes corresponding to varying heat levels.
    private static readonly colourHeats: Record<'cold' | 'warm' | 'hot', Record<'red' | 'green' | 'blue', number>> = {
        cold: { red: 146, green: 245, blue: 121 },
        warm: { red: 247, green: 255, blue: 135 },
        hot: { red: 255, green: 96, blue: 96 }
    };

    private readonly frequency: number | null;

    public readonly actionable: Actionable;

    constructor(actionable: Actionable, frequency: number | null) {
        this.actionable = actionable;
        this.frequency = frequency;
    }

    public get value(): number {
        const elapsedDays = this.actionable.elapsedDays;

        if (this.frequency === null || this.actionable.lastDone === null || elapsedDays === null) {
            return 1;
        }

        return elapsedDays / (elapsedDays + this.frequency);
    }

    /**
     * Get a smoothly interpolated colour code.
     * @param start The colour code returned for a `level` of `0`.
     * @param middle The colour code returned for a `level` of the colour transition point, defined in `Urgency`.
     * @param end The colour code returned for a `level` of `1`.
     * @returns A colour code corresponding to `level`.
     */
    private colourTransition(start: number, middle: number, end: number): number {
        const elapsedDays = this.actionable.elapsedDays;

        if (this.frequency === null || elapsedDays === null) return end;

        const criticalPoint = Urgency.colourTransitionPoint * this.frequency;

        if (elapsedDays <= criticalPoint) {
            const proportion = (elapsedDays * (criticalPoint + 1)) / (criticalPoint * (elapsedDays + 1))
            return start + (middle - start) * proportion;
        } else {
            const proportion = 1 - 1 / (elapsedDays + 1 - criticalPoint);
            return middle + (end - start) * proportion;
        }
    }

    public get colour(): { red: number, green: number, blue: number } {
        const red = this.colourTransition(Urgency.colourHeats.cold.red, Urgency.colourHeats.warm.red, Urgency.colourHeats.hot.red);
        const green = this.colourTransition(Urgency.colourHeats.cold.green, Urgency.colourHeats.warm.green, Urgency.colourHeats.hot.green);
        const blue = this.colourTransition(Urgency.colourHeats.cold.blue, Urgency.colourHeats.warm.blue, Urgency.colourHeats.hot.blue);

        return { red, green, blue }
    }

    public static compare(urgencyA: Urgency, urgencyB: Urgency, order: 'ascending' | 'descending' = 'ascending') {
        let keyA: number | null;
        let keyB: number | null;

        if (urgencyA.value === urgencyB.value) {
            keyA = urgencyA.frequency;
            keyB = urgencyB.frequency;
        } else {
            keyA = urgencyA.value;
            keyB = urgencyB.value;
        }

        switch (order) {
            case 'ascending':   return (keyA === null) ? -1 : (keyB === null) ? 1   : keyA - keyB;
            case 'descending':  return (keyA === null) ? 1  : (keyB === null) ? -1  : keyB - keyA;
        }
    }

    public toString(): string {
        return `${Math.round(this.value * 200)} %`;
    }
}

export class Actionable {
    public readonly name: string;
    public readonly frequency: number | null;
    public readonly urgency: Urgency;

    public get lastDone(): Date | null {
        return this._lastDone;
    }

    public get elapsedDays(): number | null {
        if (this.lastDone === null) return null;

        const lastDoneMs = this.lastDone.getTime();
        const todayMs = new Date().setHours(0, 0, 0, 0);

        return (todayMs - lastDoneMs) / (1000 * 60 * 60 * 24);
    }

    private set lastDone(value: Date | null) {
        const newLastDone = value;
        newLastDone?.setHours(0, 0, 0, 0);

        this._lastDone = value;
    }

    private readonly file: TFile;
    private readonly app: App;
    private _lastDone: Date | null;

    constructor(file: TFile, app: App, name: string, frequency: number | null, lastDone: Date | null) {
        this.file = file;
        this.app = app;
        this.name = name;
        this.frequency = frequency;
        this.lastDone = this._lastDone = lastDone;
        this.urgency = new Urgency(this, this.frequency);
    }

    public static compare(actionableA: Actionable, actionableB: Actionable, order: 'ascending' | 'descending' = 'ascending') {
        return Urgency.compare(actionableA.urgency, actionableB.urgency, order);
    }

    public action(): void {
        const newLastDone = new Date();
        const newLastDoneDateString = `${newLastDone.getFullYear().toString()}-${(newLastDone.getMonth() + 1).toString().padStart(2, '0')}-${newLastDone.getDate().toString().padStart(2, '0')}`;

        this.app.fileManager.processFrontMatter(this.file, (frontmatter: Record<string, string>) => frontmatter[frontmatterKeys.lastDone] = newLastDoneDateString)
            .then((() => this.lastDone = newLastDone).bind(this))
            .catch((reason) => console.warn(`Problem encountered: ${reason}`));
    }

    public openFile(clickEvent: TargetedMouseEvent<HTMLAnchorElement>): void {
        if (clickEvent.button !== 0 && clickEvent.button !== 1) return;

        clickEvent.preventDefault();
        const path = this.file.path;
        const modEvent = Keymap.isModEvent(clickEvent);
        void this.app.workspace.openLinkText(path, '', modEvent);
    }
};

const frontmatterKeys = {
    frequency: 'Frequency',
    lastDone: 'Last Done'
} as const;

/**
 * Takes in a file object and converts it to an actionable object.
 * @param file `TFile` object to convert.
 * @param app
 * @returns `Actionable` object if YAML parsing successfully took place, `null` otherwise.
 */
export async function actionableFromFile(file: TFile, app: App): Promise<Actionable | null> {
    let frequency: number | null = null;
    let lastDone: Date | null = null;

    try {
        await app.fileManager.processFrontMatter(file, (frontmatter: Record<string, string>) => {
            frequency = parseInt(frontmatter[frontmatterKeys.frequency] || "") || null;

            const parsedLastDone = new Date(frontmatter[frontmatterKeys.lastDone] ?? "");
            lastDone = Number.isNaN(parsedLastDone.getTime()) ? null : parsedLastDone;
        });

        const baseName = file.basename || null;
        const name =
            (baseName === null) ? 'A malformed actionable name was provided.'
            : (frequency === null) ? `Add Frequency to the Actionable "${baseName}"`
            : baseName;

        return new Actionable(file, app, name, frequency, lastDone);
    } catch {
        return null;
    }
}