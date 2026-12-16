// SPDX-License-Identifier: MIT
// Copyright (c) 2022 The Pybricks Authors

import { useLocalStorage } from 'usehooks-ts';
import { Hub } from '.';

/**
 * Hook for {@link HubPicker} state backed by local storage.
 * @returns Tuple of the current state and setter (like useState()).
 */
export function useHubPickerSelectedHub() {
    // 中文教室版：只支援 SPIKE Prime，固定選擇 Prime 主機。
    const [, setHub] = useLocalStorage('hubPicker.selectedHub', Hub.Prime);
    return [Hub.Prime as Hub, setHub] as const;
}
