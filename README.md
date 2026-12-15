# pd-naja

1. [Quick start](#quick-start)
2. [Utilities](#utilities)
3. [Extensions](#extensions)
   1. [AjaxModalExtension](#ajaxmodalextension)
   2. [AjaxModalPreventRedrawExtension](#ajaxmodalpreventredrawextension)
   3. [AjaxModalUnderlyingPageLinkExtension](#ajaxmodalunderlyingpagelinkextension)
   4. [AjaxOnceExtension](#ajaxonceextension)
   5. [BtnSpinnerExtension](#btnspinnerextension)
   6. [ConfirmExtension](#confirmextension)
   7. [CookieConsentExtension](#cookieconsentextension)
   8. [FollowUpRequestExtension](#followuprequestextension)
   9. [ForceRedirectExtension](#forceredirectextension)
   10. [ForceReplaceExtension](#forcereplaceextension)
   11. [RestoreFocusExtension](#restorefocusextension)
   12. [ScrollToExtension](#scrolltoextension)
   13. [SingleSubmitExtension](#singlesubmitextension)
   14. [SnippetFormPartExtension](#snippetformpartextension)
   15. [SpinnerExtension](#spinnerextension)
   16. [SuggestExtension](#suggestextensions)
   17. [ToggleClassExtension](#toggleclassextension)
4. [Controls](#controls)
   1. [AutoSubmitControl](#autosubmitcontrol)

## Quick start
```
$ npm install naja @peckadesign/pd-naja
```

```typescript
import naja from 'naja'
import { ExtensionName } from '@peckadesign/pd-naja'

naja.registerExtension(new ExtensionName())
```

```typescript
import { controlManager } from '@peckadesign/pd-naja'
import SomeControl from '@/js/Controls/SomeControl' // `SomeControl` must implement `Control` interface
import SomeAnotherControl from '@/js/Controls/SomeAnotherControl'

// This control is only initialized on page load
controlManager.addControlOnLoad(SomeControl)

// This control will also get initialized after Naja requests
controlManager.addControlOnLive(SomeAnotherControl)

```

## Utilities
This package provides easy ways to add JS components reactive to Naja ajax events.

`Control` is meant to be used for standalone components, that might be dependent on ajax. It should be used together with `ControlManager`. Class implementing the `Control` interface **should export its instance**. Then the intended lifecycle of class is as follows:

1. `constructor` is called immediately and is also called only once. This is the ideal place for e.g. adding common event handlers to the `body`, or modifying necessary DOM properties on elements not affected by ajax.

2. The instantiated class is then added to ControlManager either by `addControlOnLoad` or `addControlOnLive`. This ensures, that on `DOMContentLoaded` the `initialize` function of class is called. This method should implement initialization of the control dependent on fully loaded DOM. The `context` argument is equal to `document` in this call.

3. In the case of using `addControlOnLive`, two methods are called after each successful Ajax request:
   1. **Optional:** Just before the snippet update, the optional `destroy` method is called. It will only be called if the [snippet update operation](https://naja.js.org/#/snippets?id=snippet-update-operation) is `replace`.

   2. The `initialize` method is called for each snippet. It is called immediately after the snippet has been updated. The `context` argument is equal to the modified nette snippet.


## Extensions

### `AjaxModalExtension`
This extension allows you to implement modal window with browser history using Naja. Extension itself is agnostic of used modal, you can use any modal plugin you want as long as you provide simple adapter implementing `AjaxModal` interface. Class implementing `AjaxModal` is only parameter recieved by constructor.

```typescript
import naja from 'naja'
import { AjaxModalExtension } from '@peckadesign/pd-naja'
import { modal } from '@/js/App/PdModal' // modal must implement AjaxModal interface 

naja.registerExtension(
	new AjaxModalExtension(modal)
)
```

#### Interface `AjaxModal`
| Property                                                                                                                                      | Description                                                                                                                                                                                                                                                                                                                                            |
|-----------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `element: Element`                                                                                                                            | Most outer element of the modal window.                                                                                                                                                                                                                                                                                                                |
| `reservedSnippetIds: string[]`                                                                                                                | List of snippet id's, that are neccessary for modal to work, e.g. `snippet--modal`.                                                                                                                                                                                                                                                                    |
| `show(opener: Element \| undefined, options: any, event: BeforeEvent \| PopStateEvent): void`                                                 | Method that is called for opening the modal. `opener` is the element causing the opening, event is the associated event.                                                                                                                                                                                                                               |
| `hide(event: SuccessEvent \| PopStateEvent \| MouseEvent): void`                                                                              | Method that is called for closing the modal either as a result of `closeModal` property in ajax response, as a result of navigating using browser history, or (with `AjaxModalUnderlyingPageLinkExtension`) as a result of a click on a link to the page under the modal.                                                                            |                                            
| `isShown(): boolean`                                                                                                                          | Should return wheter the modal is opened or not.                                                                                                                                                                                                                                                                                                       |
| `onShow: (callback: EventListener) => void`<br/>`onHide: (callback: EventListener) => void`<br/>`onHidden: (callback: EventListener) => void` | The extension needs to attach some handlers when show, hide or hidden happens. These functions should provide a way to add listeners to such events.                                                                                                                                                                                                   |
| `dispatchLoad?: (options: any, event: SuccessEvent \| PopStateEvent) => void`                                                                 | If you provide this method, extension will call it whenever the content is changed (loaded).                                                                                                                                                                                                                                                           |
| `getOptions(opener: Element): any`                                                                                                            | If you need to change some modal settings based on opener element, you can do that in this function. Return value of this function is stored in `localStorage` (or wherever is Naja configured to store states) and also in `HistoryState`. Bear in mind that this introduces some limitations of what can be returned (e.g. no `Element` is allowed). | 
| `setOptions(options: any): void`                                                                                                              | Counterpart of `getOptions` method, you can use this method to restore modal settings based on `options`.                                                                                                                                                                                                                                              |

#### Event `ajaxModalClosed`
Dispatched on `document` after the modal has been closed, including the return in the history to the page under the modal.

### `AjaxModalPreventRedrawExtension`
Occasionally we may have an ajax request invoked inside the modal window, but this request is not related to the modal window itself. However, because it is invoked from within the modal window, the HTTP header `Pd-Modal-Opened` is set. If enabled, this extension adds another header to the request, namely `Pd-Modal-Prevent-Redraw`. The extension can be enabled by adding the `data-naja-modal-prevent-redraw` data attribute to the interacted element, or by adding `pdModalPreventRedraw` to options.

### `AjaxModalUnderlyingPageLinkExtension`
With this extension, a non-ajax link inside the modal leading to the page under the modal (same origin and path, the query and the hash are ignored) closes the modal instead of loading the page again. When the link has a hash, the page is scrolled to its target after the modal is closed and the history has returned to the page under the modal, and the hash is added to the URL (using `history.replaceState()`, so the CSS `:target` is not applied). The focus is moved to the target, so the sequential focus navigation continues from it; a target which is not focusable gets a temporary `tabindex="-1"`, removed on blur. Projects styling `:focus` instead of `:focus-visible` may want to hide the outline of such targets, e.g. `[tabindex="-1"]:focus:not(:focus-visible) { outline: none }`. Links opened in another browsing context (a `target` other than `_self`, including `<base target>`) and links with `download` are not affected.

Because the query is ignored, a non-ajax link to the same path with a different query only closes the modal as well; e.g. a signal link (`?do=…`), a pagination or a language switch is not followed. Such links inside the modal have to be ajax links, or the extension must not be used.

The extension takes the same `modal` as `AjaxModalExtension` and has to be registered after it:

```typescript
naja.registerExtension(new AjaxModalExtension(modal))
naja.registerExtension(new AjaxModalUnderlyingPageLinkExtension(modal))
```

The page under the modal is the URL shown right before the modal has been opened (when the modal is opened by going forward in the history, the URL of the last non-modal state). It is available through `getUnderlyingPageUrl()` while the modal is open, it is `null` when it is not known (e.g. after the page has been refreshed with the modal opened).

### `AjaxOnceExtension`
This extension allows you to specify for a given element that the request will only be made on the first interaction. For example, for collapsible boxes, it is possible to make the request only once, when they are expanded for the first time. It is enabled by setting `data-naja-once` on the interacted element and allows the same element to control the collapsible box and make a request at the same time, without creating multiple unnecessary requests.

### `BtnSpinnerExtension`
Extension that allows you to add a spinner element to a certain button. In some cases, the overlay spinner for an area might not be neccessary and overlaying only the button might be sufficient. To use this extension, you have to add a data atributte data-naja-btn-spinner to the button element or data-naja-spinner="btn". In the latter case, the [SpinnerExtension](#spinnerextension) is also disabled automatically.

When loaded, the extension also automatically adds button spinners to all non-ajax forms. This can be disabled on a per-button basis by setting `data-no-spinner` or `data-no-btn-spinner` on the button element.

The extension constructor receives 3 parameters:

| Parameter                                                                | Description                                                                                                                                                             |
|--------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `spinner: ((props?: any) => Element) \| Element`                         | Mandatory parameter. It should either be function return the spinner element, or directly element.                                                                      |
| `getSpinnerProps: ((initator: Element) => any) \| undefined = undefined` | If you provide `spinner` as a function, you might also provide function to get settings from ajax initiator. Returned value is passed as a `props` to `spinner()` call. |
| `timeout: number = 60000`                                                | Timeout in milliseconds after which the spinner is removed for non-ajax forms. Ajax forms will use the Naja / Request API timeout (if there is one).                    |


### `ConfirmExtension`
Simple extension that uses `window.confirm` before making the request, allowing the user to prevent the request from being made. It is enabled by setting the data attribute `data-confirm`. The value of the attribute is used as a parameter for the `window.confirm` call.

### `CookieConsentExtension`
This extension handles a cookie consent bar submitted via Naja. On load it looks for the consent element matching `.js-cookie-consent` and, if found, opens it as an accessible dialog using [`a11y-dialog`](https://a11y-dialog.netlify.app/). The form inside the bar is expected to match `.js-cookie-consent__form`.

When the form is submitted (via Naja), the extension reads the accepted categories and runs the matching scripts that were deferred until consent was given. The behaviour of the buttons is driven by data attributes:

| Attribute                                                          | Element        | Description                                                                                                                                |
|--------------------------------------------------------------------|----------------|------------------------------------------------------------------------------------------------------------------------------------------|
| `data-cookie-consent-accept-all`                                   | submit button  | When the form is submitted by this button, all categories are accepted regardless of the checkbox state.                                  |
| `data-cookie-consent-reject-all`                                   | submit button  | When the form is submitted by this button, no category is accepted (even the checked ones).                                               |
| `data-cookie-consent-category="<category>"`                        | form input     | Marks an input as belonging to a consent category. The category is accepted when the input is checked (or when "accept all" is used).     |
| `data-cookie-consent="<category>"`                                 | `<script>` tag | Script that is executed only after consent for the given `<category>` has been granted.                                                   |

Scripts that should wait for consent are rendered as inert `<script type="text/plain" data-cookie-consent="…">` tags. Once their category is accepted, the extension recreates them as runnable `<script>` elements (preserving `src`, `async`, `defer`, `crossOrigin` and `referrerPolicy`).

After a successful submit the bar is closed: the extension dispatches a `cookieConsentBeforeClose` event, sets `data-modal-closing="true"` on the element (so a closing animation can run) and removes the element after the duration read from the `--pd-modal-closing-duration` CSS custom property, finally dispatching `cookieConsentAfterClose`.

This extension depends on [`a11y-dialog`](https://www.npmjs.com/package/a11y-dialog), which is declared as an optional peer dependency. If you use this extension, install it alongside pd-naja:

```
$ npm install a11y-dialog
```

```typescript
import naja from 'naja'
import { CookieConsentExtension } from '@peckadesign/pd-naja'

naja.registerExtension(new CookieConsentExtension())
```

### `FollowUpRequestExtension`
This extension allows you to chain multiple requests. This is useful, for example, within modals, where after redrawing the modal, you may need to redraw the page below it as well. This page may be from a different presenter, so you need to redraw with a different request. When used, this extension checks for the presence of `followUpUrl` in the payload. This is the URL to which the follow up request will be made.

### `ForceRedirectExtension`
This extension allows you to force redirect the page to a specific URL. When imported, it checks for the presence of `forceRedirect` in the payload and then redirects to it. 

### `ForceReplaceExtension`
If you are using content prepending or appending on snippets, you may need to force replace their content when certain elements have been interacted with. For example, if you have an infinite pager with new items appended, you may need to clear the snippet when some sort of filtering request has been made. This extension changes the snippet operation to `replace` when enabled by using the `data-naja-snippet-force-replace attribute` on the interacted element. See [Snippet update operation](https://naja.js.org/#/snippets?id=snippet-update-operation) in the Naja docs for more information about update operations.

### `RestoreFocusExtension`
When a snippet is redrawn, the focused element inside it is replaced and the focus falls back to the `body`. This extension remembers the focused element before the snippet update and moves the focus (including the caret position) to the element with the same `id` in the new content. If the user moves the focus elsewhere while the request is running, the focus follows the user.

The element triggering the request may also lose the focus before the response arrives, e.g. a submit button disabled by `SingleSubmitExtension` or `BtnSpinnerExtension`. If it had the focus when the request started and the focus is lost once the request is complete, the focus is returned to it.

**The element must have an `id`**, the elements are paired by it. Form controls rendered by Nette have it, other elements (links, buttons) need it to be added in the template. You can turn the behaviour off using `data-naja-restore-focus="off"` on the element or any of its ancestors.

By default, the new element keeps the value rendered by the server. If the user may have been typing into the element while the request was running (e.g. a filter form submitted when the user leaves another input), add `data-naja-restore-value` to the element or any of its ancestors. The value is then restored as well, but only if the user changed it (the value differs from its `defaultValue`).

```html
<form … data-naja-restore-value>
	<input id="price-from" …>
	<input id="price-to" …>
</form>
```

The focus is moved without scrolling the page. If you want to scroll the focused element into view, pass the [`scrollIntoView()` options](https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView#scrollintoviewoptions) to the constructor. You can override them (or turn the scrolling off using `off`) per element with `data-naja-restore-focus-scroll-options` on the element or any of its ancestors.

```typescript
naja.registerExtension(new RestoreFocusExtension({ block: 'nearest' }))
```

```html
<form … data-naja-restore-focus-scroll-options="off">
	…
</form>
```

### `ScrollToExtension`
Extension that gives you the ability to scroll with the page when the ajax request starts (or finishes). This extension takes a `defaultScrollToEvent: 'before' | 'success'` parameter in the constructor. This parameter defines on which event the scrolling will occur by default. The element to scroll to is defined using a `data-naja-scroll-to` attribute containing selector. You can also change the default value of event per request using `data-naja-scroll-to-event`. It uses the `element.scrollIntoView()` method in the background. You can pass options to the call by defining the `data-naja-scroll-to-options` attribute on the trigger element.

### `SingleSubmitExtension`
Most of the time it is desirable to allow only single form submissions and prevent duplicate submissions, e.g. by double-clicking a button. This extension disables all buttons within a form on submission. It also works for non-ajax forms where there is a timeout after which the buttons are re-enabled. This extension is enabled by default for all forms, but can be disabled by setting a data attribute `data-naja-single-submit="off"`.

There are 2 parameters passed to the constructor:

| Parameter                      | Description                                                                                                                                                             |
|--------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `buttonDisabledClass?: string` | Class name added to the buttons disabled by this extension. Defaults to null.                                                                                           |
| `timeout: number = 60000`      | Timeout in milliseconds after which the spinner is removed for non-ajax forms. Ajax forms will use the Naja / Request API timeout (if there is one). |

### `SnippetFormPartExtension`
By default, Naja and netteForms and pdForms expect the snippets to be outer wrappers of the form elements. Because of this, if the snippet is inside the form, the validations and nette toggles may not work properly. This extension simply calls the `Nette.initForm()` method for each form that contains a redrawn snippet. The method itself doesn't attach any handlers if the form has the `formnovalidate` attribute (which it sets itself on initialisation), but the toggles are initialised beforehand.

### `SpinnerExtension`

This extension allows you to add configurable loading indicator to ajax request. Constructor recieves following 4 parameters:

| Parameter                                                                | Description                                                                                                                                                             |
|--------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `spinner: ((props?: any) => Element) \| Element`                         | Mandatory parameter. It should either be function return the spinner element, or directly element.                                                                      |
| `getSpinnerProps: ((initator: Element) => any) \| undefined = undefined` | If you provide `spinner` as a function, you might also provide function to get settings from ajax initiator. Returned value is passed as a `props` to `spinner()` call. |
| `ajaxSpinnerWrapSelector = '.ajax-wrap'`                                 | See below.                                                                                                                                                              |
| `ajaxSpinnerTargetSelector = '.ajax-spinner'`                            | See below                                                                                                                                                               |

The logic for spinner target is as follows:
1. The extension can be disabled by using `data-naja-spinner="off"`.
3. The extension is also disabled if `data-naja-spinner="btn"` is set. In this case the spinner rendering is up to [`BtnSpinnerExtension`](#btnspinnerextension), which will be enabled automatically.
2. If there is `data-naja-spinner` with different value, this value is used as a selector for element into which the spinner element is appended.
3. If there is no `data-naja-spinner`, closest `ajaxSpinnerWrapSelector` is being searched for and:
   1. If there is `ajaxSpinnerTargetSelector` inside, this element is used as a target for placing spinner element.
   2. If not, the spinner element is appended into `ajaxSpinnerWrapSelector` itself.


### `SuggestExtension`
This extension allows you to implement a suggestion box. It uses a form element with a dedicated suggestion button to submit the form using ajax. The result of the request is expected to be the redrawing of the snippet with results. See below for a detailed description of the elements. The extension constructor takes optional an `spinnerExtension: SpinnerExtension`, `spinner` and `getSpinnerProps` parameters, the types of the latter two parameters are described in the [`SpinnerExtension`](#spinnerextension) and [`BtnSpinnerExtension`](#btnspinnerextension).

If the `spinnerExtension` is passed and the latter two are omitted, they are set by the passed extension instance. In addition, the target element for the spinner is determined as in the `SpinnerExtension` algorithm (4). The fallback target is always the form element.

At a minimum, these HTML elements are expected for the extension to work:

| Selector             | Element type                             | Description                                                                                                                                                                                                                       |
|----------------------|------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `.js-suggest`          | `HTMLFormElement`                        | The form element for the suggest extension. The form element can have a `data-suggest` parameter with a Suggest configuration object. See the `type SuggestOptions` in `Suggest.ts` for more information.                      |
| `.js-suggest__input`   | `HTMLInputElement`                       | Input element whose value is used as a query parameter in a suggestion request.                                                                                                                                                   |
| `.js-suggest__btn`     | `HTMLButtonElement \| HTMLInputElement` | Button used for form submission to suggestion request.                                                                                                                                                                            |
| `.js-suggest__suggest` | `HTMLElement`                              | The snippet element where the results are displayed. If there are no children elements, the extension adds a class `js-suggest__suggest--empty`. If the element should be shown, the class `js-suggest__suggest--shown` is added. |
| `.js-suggest__link`    | `HTMLAnchorElement`                        | Elements with this class are accessible using the keyboard arrows. Every result should have this class. When the anchor element is activated by keyboard interaction, it receives the class `js-suggest__link--active`.           |

### `ToggleClassExtension`

With this extension you can change the classes on the interacted element immediately at the start of the request. You can use it for example to mark the active element before the ajax finishes. If the request fails with an error (including user interruption), the classes will be reset to the previous state. You can specify the classes to toggle using the data attribute `data-naja-toggle-class`. This attribute expects a JSON object where keys are selectors (used as parameter for the `querySelectorAll` called on the interacted element) and values are class names to be changed. The extension uses the [`toggle()`](https://developer.mozilla.org/en-US/docs/Web/API/DOMTokenList/toggle) function, so it can also remove classes from the element. If you need to change the classes on the interacted element itself, you can use proprietary selector `:self`. For example:
```html
<a … data-naja-toggle-class='{
       ":self": "active",
       "img": "shadow rounded-full"
   }'>
	<img … class="shadow">
	…
</a>
```

This configuration would add the `active` class to the anchor element and the `rounded-full` class to the image. It would also remove the `shadow` class from the image as it was already present.

You can also target elements outside the `:scope` of an element using the proprietary `:parent` selector.

For example, the code below toggles the `active` class on the clicked element while also removing it from the previously active element inside the same parent element. If you click the same element repeatedly, the class remains because it is removed and immediately added back.
```html
<a … data-naja-toggle-class='{
       ":parent .active, :self": "active",
   }'>
	…
</a>
```

## Controls

### `AutoSubmitControl`

Submits a form automatically when its fields change. The control is initialized on forms with the `js-auto-submit` class and should be added to `ControlManager` using `addControlOnLive`.

```typescript
import { AutoSubmitControl, ControlManager } from '@peckadesign/pd-naja'

controlManager.addControlOnLive(new AutoSubmitControl())
```

- Selects, checkboxes, radios and other non-text inputs submit the form immediately after the change.
- Text-like inputs (`text`, `email`, `search`, `tel`, `password`, `url`, `number`, `date`, `time`, `datetime-local`) and textareas submit the form while the user is typing, after a delay (200 ms by default).
- The form is submitted by clicking the button with the `js-auto-submit__submit` class, so Naja handles it like a regular submission (keep the `ajax` class on the button). Without the button, the form is submitted by `naja.uiHandler.submitForm()`. Keep the button in the DOM for users without JavaScript and hide it only when JavaScript runs.

| Attribute                     | Element      | Description                                                                                                                                                                                                                                                                      |
|-------------------------------|--------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `data-auto-submit-timeout`    | form         | Delay in milliseconds before a text-like input submits the form, 200 by default.                                                                                                                                                                                                 |
| `data-auto-submit-on="change"` | form, input | Text-like inputs submit the form once the user leaves them (`focusout`) instead of while typing, but only if the value differs from the last submitted one (`defaultValue` until the first submission). Set it on the form for all its inputs, or on an input to override the form. |
| `data-auto-submit-disabled`   | input        | The change of the input does not submit the form.                                                                                                                                                                                                                                |
| `data-auto-submit-submit`     | input        | `name` of the submit button used for this input instead of the `js-auto-submit__submit` one.                                                                                                                                                                                     |

The `change` mode suits forms where the form is redrawn after each submission, e.g. a filter. Combine it with [`RestoreFocusExtension`](#restorefocusextension) and `data-naja-restore-value`, so the user does not lose the focus and the value typed into another input while the request is running. If you use [`SingleSubmitExtension`](#singlesubmitextension), turn it off on the form (`data-naja-single-submit="off"`), otherwise leaving another input of the same form during the request would not submit it.

```html
<form … class="ajax js-auto-submit"
     data-auto-submit-on="change"
     data-naja-restore-value
     data-naja-single-submit="off">
	<input id="price-from" name="from" type="number">
	<input id="price-to" name="to" type="number">
	<button class="ajax js-auto-submit__submit js:hidden" type="submit">Filter</button>
</form>
```
