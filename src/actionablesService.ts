import { App, TFile } from "obsidian";

export class Urgency {
    // The point at which the heat colour corresponding to an urgency transitions through its midpoint colour.
    private static readonly colourTransitionPoint = 0.7;

    // Colour codes corresponding to varying heat levels.
    private static readonly colourHeats: Record<'cold' | 'warm' | 'hot', Record<'red' | 'green' | 'blue', number>> = {
        cold: { red: 146, green: 245, blue: 121 },
        warm: { red: 247, green: 255, blue: 135 },
        hot: { red: 255, green: 96, blue: 96 }
    };

    private readonly actionable: Actionable;
    private readonly frequency: number;

    constructor(actionable: Actionable, frequency: number) {
        this.actionable = actionable;
        this.frequency = frequency;
    }

    public get lastDone(): Date | null {
        return this.actionable.lastDone;
    }

    public get value(): number {
        if (this.lastDone === null) {
            return 1;
        }

        const lastDoneMs = this.lastDone.getTime();
        const todayMs = new Date().setHours(0, 0, 0, 0);
        const elapsedDays = (todayMs - lastDoneMs) / (1000 * 60 * 60 * 24);

        return 4 * elapsedDays / (4 * elapsedDays + this.frequency);
    }

    /**
     * Get a smoothly interpolated colour code.
     * @param level A number in the range `[0, 1]`, with `0` corresponding to `start` and `1` corresponding to `end`.
     * @param start The colour code returned for a `level` of `0`.
     * @param middle The colour code returned for a `level` of the colour transition point, defined in `Urgency`.
     * @param end The colour code returned for a `level` of `1`.
     * @returns A colour code corresponding to `level`.
     */
    private static colourTransition(level: number, start: number, middle: number, end: number): number {
        if (level <= this.colourTransitionPoint) {
            return start + (middle - start) * level / this.colourTransitionPoint;
        } else {
            return middle + (end - start) * (level - this.colourTransitionPoint) / (1 - this.colourTransitionPoint);
        }
    }

    public get colour(): { red: number, green: number, blue: number } {
        const value = this.value;

        return {
            red: Urgency.colourTransition(value, Urgency.colourHeats.cold.red, Urgency.colourHeats.warm.red, Urgency.colourHeats.hot.red),
            green: Urgency.colourTransition(value, Urgency.colourHeats.cold.green, Urgency.colourHeats.warm.green, Urgency.colourHeats.hot.green),
            blue: Urgency.colourTransition(value, Urgency.colourHeats.cold.blue, Urgency.colourHeats.warm.blue, Urgency.colourHeats.hot.blue)
        }
    }

    public static compare(urgencyA: Urgency, urgencyB: Urgency, order: 'ascending' | 'descending' = 'ascending') {
        let keyA: number;
        let keyB: number;

        if (urgencyA.value === urgencyB.value) {
            keyA = urgencyA.frequency;
            keyB = urgencyB.frequency;
        } else {
            keyA = urgencyA.value;
            keyB = urgencyB.value;
        }

        switch (order) {
            case 'ascending': return keyA - keyB;
            case 'descending': return keyB - keyA;
        }
    }

    public toString(): string {
        return `${Math.round(this.value * 100)} %`;
    }
}

export class Actionable {
    public readonly name: string;
    public readonly frequency: number;
    public readonly urgency: Urgency;

    public get lastDone(): Date | null {
        return this.privateLastDone;
    }

    private set lastDone(value: Date) {
        const newLastDone = value;
        newLastDone.setHours(0, 0, 0, 0);

        this.privateLastDone = value;
    }

    private readonly file: TFile;
    private readonly app: App;
    private privateLastDone: Date | null;

    constructor(file: TFile, app: App, name: string, frequency: number, lastDone: Date) {
        this.file = file;
        this.app = app;
        this.name = name;
        this.frequency = frequency;
        this.lastDone = this.privateLastDone = lastDone;
        this.urgency = new Urgency(this, this.frequency);
    }

    public static compare(actionableA: Actionable, actionableB: Actionable, order: 'ascending' | 'descending' = 'ascending') {
        return Urgency.compare(actionableA.urgency, actionableB.urgency, order);
    }

    public action(): void {
        const newLastDone = new Date();
        const newLastDoneDateString = `${newLastDone.getFullYear().toString()}-${(newLastDone.getMonth() + 1).toString().padStart(2, '0')}-${newLastDone.getDate().toString().padStart(2, '0')}`;

        void this.app.fileManager.processFrontMatter(this.file, (frontmatter: Record<string, string>) => {
            frontmatter[frontmatterKeys.lastDone] = newLastDoneDateString;
        }).then((() => {
            this.lastDone = newLastDone;
        }).bind(this));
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
    const name = file.basename || null;

    let frequency: number | null = null;
    let lastDone: Date | null = null;

    try {
        await app.fileManager.processFrontMatter(file, (frontmatter: Record<string, string>) => {
            frequency = parseInt(frontmatter[frontmatterKeys.frequency] || "") || null;

            const parsedLastDone = new Date(frontmatter[frontmatterKeys.lastDone] ?? "");
            lastDone = Number.isNaN(parsedLastDone.getTime()) ? null : parsedLastDone;
        });

        return (name === null || frequency === null || lastDone === null) ? null : new Actionable(file, app, name, frequency, lastDone);
    } catch {
        return null;
    }
}