import naja from 'naja'
import { Control } from '../types'
import { isDatasetTruthy } from '../utils'

const delayedTextInputs = [
	'text',
	'email',
	'search',
	'tel',
	'password',
	'url',
	'number',
	'date',
	'time',
	'datetime-local'
]

export class AutoSubmitControl implements Control {
	// A static getter instead of a static property, see `Suggest`.
	public static get selector(): string {
		return '.js-auto-submit'
	}

	// The last submitted value of inputs in the `change` mode. Until the form is submitted, the value rendered by
	// the server (`defaultValue`) is used. A form which is not redrawn after the submission keeps its `defaultValue`,
	// so it cannot be relied upon after the first submission.
	private readonly submittedValues = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>()

	public initialize(context: Element | Document): void {
		const forms = context.querySelectorAll<HTMLFormElement>(AutoSubmitControl.selector)

		forms.forEach((form) => this.initializeForm(form))
	}

	private initializeForm(form: HTMLFormElement): void {
		const submit = form.querySelector<HTMLElement>(`${AutoSubmitControl.selector}__submit`)
		const timeout = form.dataset.autoSubmitTimeout ? parseInt(form.dataset.autoSubmitTimeout) : 200
		let timer: ReturnType<typeof setTimeout> | undefined = undefined

		// Delay submission for "text" like inputs where the user writes the input
		form.addEventListener('input', (event: Event | CustomEvent) => {
			if (!this.isTextInput(event.target) || this.submitsOnLeave(event.target, form)) {
				return
			}

			clearTimeout(timer)

			timer = setTimeout(() => this.handleChange(event.target as HTMLElement, submit, form), timeout)
		})

		// In the `change` mode, "text" like inputs are submitted once the user leaves them with a value different from
		// the last submitted one. The native `change` event is not used, it is not dispatched for a value set by
		// a script (e.g. restored by `RestoreFocusExtension` after the snippet has been redrawn).
		form.addEventListener('focusout', (event: FocusEvent) => {
			const target = event.target

			if (
				!this.isTextInput(target) ||
				!this.submitsOnLeave(target, form) ||
				target.value === this.getSubmittedValue(target)
			) {
				return
			}

			clearTimeout(timer)

			// Chrome dispatches `focusout` synchronously while a focused input is being removed, i.e. when the
			// snippet containing it is redrawn. The removed form must not be submitted, so the check is postponed
			// until the snippet update has finished.
			timer = setTimeout(() => {
				if (target.isConnected) {
					this.handleChange(target, submit, form)
				}
			})
		})

		// Covers the submission by this control as well as by the user (e.g. Enter in the input)
		form.addEventListener('submit', () => this.storeSubmittedValues(form))

		// Submit immediately after input changed, unless the ` QuantityInput ` component triggered the change
		form.addEventListener('change', (event: Event | CustomEvent) => {
			if (
				event.target instanceof HTMLTextAreaElement ||
				(event.target instanceof HTMLInputElement &&
					delayedTextInputs.includes(event.target.type) &&
					((event as CustomEvent).detail === undefined || (event as CustomEvent).detail.isTrigger !== true))
			) {
				return
			}

			clearTimeout(timer)

			if ((event as CustomEvent).detail?.isTrigger) {
				timer = setTimeout(() => this.handleChange(event.target as HTMLElement, submit, form), timeout)
			} else {
				this.handleChange(event.target as HTMLElement, submit, form)
			}
		})
	}

	private getSubmittedValue(input: HTMLInputElement | HTMLTextAreaElement): string {
		return this.submittedValues.get(input) ?? input.defaultValue
	}

	private storeSubmittedValues(form: HTMLFormElement): void {
		Array.from(form.elements).forEach((element) => {
			if (this.isTextInput(element)) {
				this.submittedValues.set(element, element.value)
			}
		})
	}

	private isTextInput(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
		return (
			target instanceof HTMLTextAreaElement ||
			(target instanceof HTMLInputElement && delayedTextInputs.includes(target.type))
		)
	}

	// The mode is set by `data-auto-submit-on` on the form and may be overridden on the input itself.
	private submitsOnLeave(target: HTMLElement, form: HTMLFormElement): boolean {
		return (target.dataset.autoSubmitOn ?? form.dataset.autoSubmitOn) === 'change'
	}

	private handleChange(target: HTMLElement, fallbackSubmit: HTMLElement | null, form: HTMLFormElement): void {
		if (isDatasetTruthy(target, 'autoSubmitDisabled')) {
			return
		}

		// The element triggering the change may request a specific submit button by its `name` via
		// `data-auto-submit-submit`; otherwise the `.js-auto-submit__submit` fallback is used.
		const submitName = target.dataset.autoSubmitSubmit
		const submit = submitName
			? ((form.elements.namedItem(submitName) as HTMLElement | null) ?? fallbackSubmit)
			: fallbackSubmit

		if (submit) {
			submit.click()
		} else {
			// `submitForm()` does not dispatch the `submit` event
			this.storeSubmittedValues(form)
			naja.uiHandler.submitForm(form)
		}
	}
}
