import {
	Plugin
} from 'obsidian';
import {
	DEFAULT_SETTINGS,
	ActionablesPluginSettings
} from './settings';
import {
	ActionablesBasesView
} from './actionables-bases-view';

export const ActionablesViewType: string = 'actionables';
export const ActionablesFolderPathKey: string = 'actionables-path';

export default class ActionablesPlugin extends Plugin {
	settings!: ActionablesPluginSettings;

	async onload() {
		await this.loadSettings();

		this.registerBasesView(ActionablesViewType, {
			name: 'Actionables',
			icon: 'clock-check',
			factory: (controller, containerEl) => new ActionablesBasesView(controller, containerEl),
			options: () => ([
				{
					type: 'text',
					displayName: 'Actionables Path',
					key: ActionablesFolderPathKey
				}
			])
		});
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<ActionablesPluginSettings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
