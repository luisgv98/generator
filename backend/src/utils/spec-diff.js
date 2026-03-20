export function createSpecDiff(previousSpec, finalSpec) {
  return {
    summary: buildSummary(previousSpec, finalSpec),
    changes: diffValues('', previousSpec, finalSpec),
  };
}

function buildSummary(previousSpec, finalSpec) {
  const changes = diffValues('', previousSpec, finalSpec);

  return {
    totalChanges: changes.length,
    hasChanges: changes.length > 0,
    changedPaths: changes.map((change) => change.path),
  };
}

function diffValues(path, previousValue, nextValue) {
  if (isPrimitive(previousValue) || isPrimitive(nextValue)) {
    if (!isEqual(previousValue, nextValue)) {
      return [
        {
          type: 'changed',
          path: path || '$',
          previousValue,
          nextValue,
        },
      ];
    }

    return [];
  }

  if (Array.isArray(previousValue) || Array.isArray(nextValue)) {
    return diffArrays(path || '$', previousValue ?? [], nextValue ?? []);
  }

  return diffObjects(path || '$', previousValue ?? {}, nextValue ?? {});
}

function diffObjects(path, previousObject, nextObject) {
  const allKeys = new Set([
    ...Object.keys(previousObject || {}),
    ...Object.keys(nextObject || {}),
  ]);

  const changes = [];

  for (const key of allKeys) {
    const previousValue = previousObject?.[key];
    const nextValue = nextObject?.[key];
    const currentPath = `${path}.${key}`;

    if (!(key in (previousObject || {}))) {
      changes.push({
        type: 'added',
        path: currentPath,
        previousValue: undefined,
        nextValue,
      });
      continue;
    }

    if (!(key in (nextObject || {}))) {
      changes.push({
        type: 'removed',
        path: currentPath,
        previousValue,
        nextValue: undefined,
      });
      continue;
    }

    changes.push(...diffValues(currentPath, previousValue, nextValue));
  }

  return changes;
}

function diffArrays(path, previousArray, nextArray) {
  if (isEqual(previousArray, nextArray)) {
    return [];
  }

  return [
    {
      type: 'changed',
      path,
      previousValue: previousArray,
      nextValue: nextArray,
    },
  ];
}

function isPrimitive(value) {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

function isEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}