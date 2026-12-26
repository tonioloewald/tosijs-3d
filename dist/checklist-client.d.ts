export interface ChecklistItemSpec {
    id?: string;
    text: string;
    url?: string;
    steps?: string[];
}
export interface ChecklistSpec {
    id?: string;
    title: string;
    items?: (ChecklistItemSpec | string)[];
    sections?: {
        title?: string;
        items: (ChecklistItemSpec | string)[];
    }[];
}
export interface ChecklistItemAnswer {
    verdict: 'pass' | 'fail' | null;
    comment: string;
}
export interface ChecklistState {
    list: (ChecklistSpec & {
        id: string;
    }) | null;
    answers: Record<string, ChecklistItemAnswer>;
    total: number;
    pass: number;
    fail: number;
    open: number;
}
export interface ChecklistAnswerBody {
    listId: string;
    itemId: string;
    verdict: 'pass' | 'fail' | null;
    comment: string;
    page?: string;
    schematic?: string;
}
export declare const CHECKLIST_ENDPOINT = "/__checklist";
/** Where the scene asks: where your server mounted `checklistHandler`. */
export declare function setChecklistEndpoint(path: string): void;
/** Was the page served by a dev server with a checklist endpoint? */
export declare const hasChecklistEndpoint: () => boolean;
/** The posted list and its answers, or null (none, or not this page's to see). */
export declare function fetchChecklist(fetcher?: typeof fetch): Promise<ChecklistState | null>;
/** Send one answer, gzipped: an error message, or null when it saved. */
export declare function sendChecklistAnswer(body: ChecklistAnswerBody, fetcher?: typeof fetch): Promise<string | null>;
/**
 * Send answers one after another, and one that failed again when `retry` is
 * called (the next poll), a few times. Only an item's NEWEST answer is ever
 * sent again: an older one that failed while a newer was waiting its turn is
 * dropped, or it would go last and undo it.
 */
export declare function answerSender<T extends {
    itemId: string;
}>(options: {
    /** Send one; a string says why it failed. */
    post: (listId: string, change: T) => Promise<string | null>;
    /** It arrived. */
    sent?: (change: T) => void;
    /** How each send went (`failed` null: it arrived). */
    report?: (change: T, failed: string | null, tries: number) => void;
    /** How often a failed answer is sent again (5). */
    tries?: number;
}): {
    send: (listId: string, change: T) => Promise<void>;
    retry: () => Promise<void>;
};
//# sourceMappingURL=checklist-client.d.ts.map