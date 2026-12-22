/** Credits: procedural assets, libraries with their versions, thanks, app version. */
import { t } from '../core/i18n';
import pkg from '../../package.json';
import { View, el, type ElChild } from './ui';
import { backButton, panel, section } from './widgets';

export interface CreditsViewOptions {
  readonly onBack: () => void;
}

const LIBRARIES: readonly string[] = [
  'phaser',
  'vite',
  'typescript',
  'vitest',
  'eslint',
  'prettier',
];

type Deps = Record<string, string> | undefined;

function versionOf(name: string): string {
  const deps = pkg.dependencies as Deps;
  const dev = pkg.devDependencies as Deps;
  return deps?.[name] ?? dev?.[name] ?? '';
}

export function appVersion(): string {
  return pkg.version;
}

export function libraryList(): readonly { readonly name: string; readonly version: string }[] {
  return LIBRARIES.map((name) => ({ name, version: versionOf(name) }));
}

export class CreditsView extends View {
  constructor(private readonly options: CreditsViewOptions) {
    super('section', 'view overlay meta-view credits-view');
  }

  protected build(): void {
    const libs = section(t('views.credits.libs'), [
      el(
        'ul',
        { class: 'meta-list' },
        libraryList().map((entry) =>
          el('li', { text: `${entry.name}${entry.version ? ` ${entry.version}` : ''}` }),
        ),
      ),
    ]);
    const blocks: ElChild[] = [
      section(t('views.credits.assets'), [
        el('p', { class: 'meta-text', text: t('views.credits.assets.text') }),
      ]),
      libs,
      section(t('views.credits.thanks'), [
        el('p', { class: 'meta-text', text: t('views.credits.thanks.text') }),
      ]),
      el('p', {
        class: 'meta-version',
        text: t('views.credits.version', { version: appVersion() }),
      }),
    ];
    this.root.append(panel(t('views.credits.title'), blocks, [backButton(this.options.onBack)]));
  }
}
