import {
	BasesView,
	QueryController,
	TFile,
	TFolder
} from 'obsidian';
import {
    ActionablesViewType,
    ActionablesFolderPathKey
} from './main';
import {
    render
} from 'preact';
import {
    Actionable,
    actionableFromFile
} from './actionablesService';
import {
    ActionablesGrid
} from './components/ActionablesGrid';

export class ActionablesBasesView extends BasesView {
	readonly type = ActionablesViewType;

	private containerEl: HTMLElement;

	constructor(controller: QueryController, parentEl: HTMLElement) {
		super(controller);
		this.containerEl = parentEl.createDiv({ cls: 'actionables-container' });
        this.renderView()
			.catch((reason) => console.warn(`Problem encountered: ${reason}`));
	}

    private async renderView(): Promise<void> {
        const actionables = await this.getAllActionables();

        if (actionables === null) {
            this.undrenderView();
            return;
        }

        render(<ActionablesGrid actionables={actionables}/>, this.containerEl);
    }

    private undrenderView(): void {
        render(null, this.containerEl);
    }

    onload(): void {
        this.undrenderView();
    }

	private get actionablesFolderPath(): string | null {
		return String(this.config?.get(ActionablesFolderPathKey)) || null;
	}

	public onDataUpdated(): void {
		this.renderView()
			.catch((reason) => console.warn(`Problem encountered: ${reason}`));
	}

	private async getAllActionables(actionables: Actionable[] = [], folder: TFolder | null | undefined = undefined): Promise<Actionable[] | null> {
		if (folder === undefined) {
			if (this.actionablesFolderPath === null) return null;
			folder = this.app.vault.getFolderByPath(this.actionablesFolderPath);
		}

		if (folder === null) return null;

		for (const abstractFile of folder.children) {
			if (abstractFile instanceof TFile) {
				const actionable = await actionableFromFile(abstractFile, this.app);
				if (actionable !== null) actionables.push(actionable);
			} else if (abstractFile instanceof TFolder) {
				await this.getAllActionables(actionables, abstractFile);
			}
		}

		return actionables;
	}
}
