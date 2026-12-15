import { AfterUpdateEvent, BeforeUpdateEvent, CompleteEvent, Extension, InteractionEvent, Naja } from 'naja'
import { isDatasetFalsy, isDatasetTruthy } from '../utils'

type TextControl = HTMLInputElement | HTMLTextAreaElement

type FocusState = {
	snippet: Element
	id: string
	value: string | undefined
	selectionStart: number | null
	selectionEnd: number | null
}

declare module 'naja' {
	interface Options {
		restoreFocusInteractionId?: string
	}
}

export class RestoreFocusExtension implements Extension {
	private focusState: FocusState | undefined
	private readonly scrollOptions: ScrollIntoViewOptions | undefined

	public constructor(scrollOptions?: ScrollIntoViewOptions) {
		this.scrollOptions = scrollOptions
	}

	public initialize(naja: Naja): void {
		naja.uiHandler.addEventListener('interaction', this.storeInteraction.bind(this))
		naja.snippetHandler.addEventListener('beforeUpdate', this.storeFocus.bind(this))
		naja.snippetHandler.addEventListener('afterUpdate', this.restoreFocus.bind(this))
		naja.addEventListener('complete', this.restoreInteractionFocus.bind(this))
	}

	// The element triggering the request may lose the focus before the response arrives, e.g. a submit button
	// disabled by `SingleSubmitExtension` or `BtnSpinnerExtension`. It is remembered here, so the focus can be returned
	// to it once the request is complete.
	private storeInteraction(event: InteractionEvent): void {
		const { element, options } = event.detail

		if (element instanceof HTMLElement && element.id && element === document.activeElement && this.isEnabled(element)) {
			options.restoreFocusInteractionId = element.id
		}
	}

	private storeFocus(event: BeforeUpdateEvent): void {
		const { snippet } = event.detail
		const element = document.activeElement

		if (!(element instanceof HTMLElement) || !element.id || !snippet.contains(element) || !this.isEnabled(element)) {
			return
		}

		const isTextControl = this.isTextControl(element)
		const restoreValueSetting = element.closest('[data-naja-restore-value]')
		const restoreValue =
			isTextControl &&
			element.value !== element.defaultValue &&
			restoreValueSetting !== null &&
			isDatasetTruthy(restoreValueSetting, 'najaRestoreValue')

		this.focusState = {
			snippet,
			id: element.id,
			value: restoreValue ? element.value : undefined,
			selectionStart: isTextControl ? element.selectionStart : null,
			selectionEnd: isTextControl ? element.selectionEnd : null
		}
	}

	private restoreFocus(event: AfterUpdateEvent): void {
		const focusState = this.focusState

		if (!focusState || focusState.snippet !== event.detail.snippet) {
			return
		}

		this.focusState = undefined

		const element = document.getElementById(focusState.id)

		// The element may survive the update (e.g. the `append` operation), then the focus has not been lost.
		if (!element || element === document.activeElement) {
			return
		}

		if (focusState.value !== undefined && this.isTextControl(element)) {
			element.value = focusState.value
		}

		this.focus(element)

		if (focusState.selectionStart !== null && focusState.selectionEnd !== null && this.isTextControl(element)) {
			element.setSelectionRange(focusState.selectionStart, focusState.selectionEnd)
		}
	}

	private restoreInteractionFocus(event: CompleteEvent): void {
		const { error, options, payload } = event.detail
		const id = options.restoreFocusInteractionId

		// In the case of a redirect, the follow-up request carries the same options and finishes the job.
		if (error || !id || payload?.redirect) {
			return
		}

		// Postponed, so the other extensions can enable the element again in their `complete` handlers first.
		setTimeout(() => {
			// The focus has been moved by the user or by `restoreFocus()`, only the lost focus is returned.
			if (document.activeElement !== null && document.activeElement !== document.body) {
				return
			}

			const element = document.getElementById(id)

			if (element) {
				this.focus(element)
			}
		})
	}

	private focus(element: HTMLElement): void {
		element.focus({ preventScroll: true })

		const scrollOptions = this.getScrollOptions(element)

		if (scrollOptions) {
			element.scrollIntoView(scrollOptions)
		}
	}

	// The default scroll options passed to the constructor may be overridden (or turned off by `off`) using
	// `data-naja-restore-focus-scroll-options` on the element or any of its ancestors.
	private getScrollOptions(element: HTMLElement): ScrollIntoViewOptions | undefined {
		const setting = element.closest<HTMLElement>('[data-naja-restore-focus-scroll-options]')

		if (!setting) {
			return this.scrollOptions
		}

		if (isDatasetFalsy(setting, 'najaRestoreFocusScrollOptions')) {
			return undefined
		}

		return JSON.parse(setting.dataset.najaRestoreFocusScrollOptions || 'null') ?? this.scrollOptions
	}

	private isEnabled(element: HTMLElement): boolean {
		const setting = element.closest('[data-naja-restore-focus]')

		return setting === null || !isDatasetFalsy(setting, 'najaRestoreFocus')
	}

	private isTextControl(element: Element): element is TextControl {
		return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
	}
}
