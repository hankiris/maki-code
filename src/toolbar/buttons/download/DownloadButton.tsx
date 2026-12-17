// SPDX-License-Identifier: MIT
// Copyright (c) 2026 PYB-TW
//
// 只下載、不執行：把程式存到主機上，之後按主機的中間按鈕才開始跑。
// 適合比賽或展示時，先把程式放進主機，拔掉線再按按鈕執行。

import React from 'react';
import { useDispatch } from 'react-redux';
import { downloadAndRun } from '../../../hub/actions';
import { HubRuntimeState } from '../../../hub/reducers';
import { useSelector } from '../../../reducers';
import ActionButton, { ActionButtonProps } from '../../ActionButton';
import icon from './icon.svg';

type DownloadButtonProps = Pick<ActionButtonProps, 'id'>;

const DownloadButton: React.FunctionComponent<DownloadButtonProps> = ({ id }) => {
    const {
        downloadProgress,
        preferredFileFormat,
        runtime,
        useLegacyDownload,
        useLegacyStartUserProgram,
        selectedSlot,
    } = useSelector((s) => s.hub);
    const activeFile = useSelector((s) => s.editor.activeFileUuid);
    const keyboardShortcut = 'F6';
    const dispatch = useDispatch();

    return (
        <ActionButton
            id={id}
            label="只下載"
            keyboardShortcut={keyboardShortcut}
            tooltip={
                useLegacyDownload
                    ? '這台主機的韌體太舊，不支援只下載，請先更新 Pybricks 韌體'
                    : `把程式傳到主機但先不執行，之後按主機中間的按鈕開始（${keyboardShortcut}）`
            }
            icon={icon}
            enabled={
                activeFile !== null &&
                runtime === HubRuntimeState.Idle &&
                !useLegacyDownload
            }
            showProgress={false}
            progress={downloadProgress === null ? undefined : downloadProgress}
            onAction={() =>
                dispatch(
                    downloadAndRun(
                        preferredFileFormat,
                        useLegacyDownload,
                        useLegacyStartUserProgram,
                        selectedSlot,
                        undefined,
                        false,
                    ),
                )
            }
        />
    );
};

export default DownloadButton;
