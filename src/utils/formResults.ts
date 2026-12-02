/** The result of a form action that returned normally, for the tests */
export function success<Data>(data?: Data) {
  return { status: "success", data } as const;
}

/** The result of a form action that was stopped with `displayMessage("error", text)`, for the tests */
export function failure(text: string) {
  return { status: "failure", fieldErrors: {}, message: { type: "error", text } } as const;
}

/** The state of a form before its first submission, for the tests */
export const idle = { status: "idle" } as const;
