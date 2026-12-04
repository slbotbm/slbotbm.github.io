import type * as View from 'effect/ui/View';
import type * as Html from 'effect/ui/html/Html';
import type { ContentNode } from '../domain/content.ts';

export const renderContent = <Msg>(h: Html.H<Msg>, node: ContentNode): View.Content<Msg> | string =>
  node._tag === 'Text'
    ? node.value
    : h.el(node.tagName).attrs(node.attributes).children(...node.children.map((child) => renderContent(h, child)));
