
function validateOptionalDescription(description) {
  if (description === undefined || description === null) {
    return {
      valid: true,
      value: null,
    };
  }

  if (typeof description !== "string") {
    return {
      valid: false,
      value: null,
    };
  }

  return {
    valid: true,
    value: description.trim() || null,
  };
}

export default validateOptionalDescription;