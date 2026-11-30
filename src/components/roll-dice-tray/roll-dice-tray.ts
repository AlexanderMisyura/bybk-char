import { BaseComponent } from '../base';
import { button, canvas, div, form, input, span, summary } from '../utils';
import { createRoll } from 'pollyroll';
import { createDiceTray } from 'pollyroll/render';
import { diceClacks } from 'pollyroll/sounds';
import { formatRoll } from 'pollyroll/format';
import { DICE_SKIN, STORAGE_KEY, THEME_OPTIONS } from '@/models/constants';
import { createSvgChunk } from '@/utils/create-svg-chunk';
import { debounce } from '@/utils/debounce';

import styles from './roll-dice-tray.module.css';
import { getCharDataFromStorage } from '@/utils/char-data';

const PADDING_SHIFT = 8;

class RollDiceTray extends BaseComponent<'details'> {
  public rollInput: BaseComponent<'input'> = input({
    type: 'text',
    placeholder: '1d6 + 2',
    classes: [styles.rollInput],
    value: getCharDataFromStorage().diceRoll ?? '',
    oninput: () => {
      this.rollInput.getElement().setCustomValidity('');
    },
  });

  public isMuted: boolean =
    localStorage.getItem(STORAGE_KEY.IS_MUTED) === 'true';

  private rollButton: BaseComponent<'button'> = button({
    type: 'submit',
    classes: [styles.rollButton],
    title: 'Бросить кубы',
    ariaLabel: 'Бросить кубы',
  }).appendSingleSVG(
    createSvgChunk('icon-dice', { classes: [styles.rollIcon] }),
  );

  private rollForm: BaseComponent<'form'> = form(
    { classes: [styles.rollForm] },
    this.rollButton,
    this.rollInput,
  );

  private rollResult: BaseComponent<'span'> = span({
    classes: [styles.rollResult],
  });

  private rollCanvas: BaseComponent<'canvas'> = canvas({});

  private trayContainer: BaseComponent<'div'> = div(
    {
      classes: [styles.trayContainer],
    },
    this.rollCanvas,
  );

  private tray: ReturnType<typeof createDiceTray>;

  constructor() {
    super({
      elementTag: 'details',
      open: true,
      classes: [styles.container],
    });

    this.appendChildren(
      summary({ classes: [styles.summary], text: 'БРОСКИ' }),
      div(
        { classes: [styles.flexWrapper] },
        this.rollForm,
        div({}, span({ text: 'Результат: ' }), this.rollResult),
        this.trayContainer,
      ),
    );

    this.tray = createDiceTray(this.rollCanvas.getElement(), {
      clacks: diceClacks,
      sound: this.isMuted ? 0 : 0.5,
      dieScale: 2.5,
      skin: DICE_SKIN.WHITE_PLASTIC,
    });

    this.rollForm.addListener('submit', async (e: Event) => {
      e.preventDefault();

      try {
        const roll = createRoll(this.rollInput.getElement().value);
        const result = await this.tray.playRoll(roll);

        this.rollResult.setText(formatRoll(roll, result));
      } catch (error) {
        if (error instanceof Error) {
          this.rollInput
            .getElement()
            .setCustomValidity(`Ошибка ввода - ${error.message}`);
        }
      }
    });

    const preferDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

    preferDarkQuery.addEventListener('change', (event: Event) => {
      const theme = document.documentElement.getAttribute('data-theme');
      if (theme === THEME_OPTIONS.dark || theme === THEME_OPTIONS.light) return;

      this.makeDiceMatchTheme(preferDarkQuery.matches);
    });

    const themeObserver = new MutationObserver((mutationList) => {
      if (mutationList[0].attributeName === 'data-theme') {
        const theme = document.documentElement.getAttribute('data-theme');

        if (theme === THEME_OPTIONS.dark) {
          this.tray.setSkin(DICE_SKIN.OBSIDIAN_STONE);
        } else if (theme === THEME_OPTIONS.light) {
          this.tray.setSkin(DICE_SKIN.WHITE_PLASTIC);
        } else {
          this.makeDiceMatchTheme(preferDarkQuery.matches);
        }
      }
    });

    themeObserver.observe(document.documentElement, {
      attributeFilter: ['data-theme'],
    });

    document.addEventListener('DOMContentLoaded', () => this.setCanvasSize());

    window.addEventListener('resize', debounce(this.setCanvasSize.bind(this)));
  }

  private makeDiceMatchTheme(isDarkMatches: boolean) {
    if (isDarkMatches) {
      this.tray.setSkin(DICE_SKIN.OBSIDIAN_STONE);
    } else {
      this.tray.setSkin(DICE_SKIN.WHITE_PLASTIC);
    }
  }

  private setCanvasSize() {
    const containerRect = this.trayContainer
      .getElement()
      .getBoundingClientRect();

    this.rollCanvas.getElement().width =
      containerRect.width - PADDING_SHIFT * 2;
    this.rollCanvas.getElement().height =
      containerRect.height - PADDING_SHIFT * 2;
  }

  public makeRoll(roll: string) {
    this.rollInput.getElement().value = roll;
    this.rollInput.getElement().dispatchEvent(new Event('input'));
    this.rollForm.getElement().requestSubmit();

    if (!this.getElement().open) {
      this.getElement().open = true;
    }
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    localStorage.setItem(STORAGE_KEY.IS_MUTED, this.isMuted.toString());
    this.tray.setSound(this.isMuted ? 0 : 0.5);
  }
}

const rollDiceTray = new RollDiceTray();
export { rollDiceTray, type RollDiceTray };
