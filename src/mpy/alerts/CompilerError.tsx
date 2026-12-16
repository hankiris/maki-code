// SPDX-License-Identifier: MIT
// Copyright (c) 2022-2023 The Pybricks Authors

import { Button, Intent } from '@blueprintjs/core';
import { Code, Error } from '@blueprintjs/icons';
import React, { useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { editorGoto } from '../../editor/actions';
import { describeLocation, explainError } from '../../errorHelp/explain';
import { useFileStorageUuid } from '../../fileStorage/hooks';
import type { CreateToast } from '../../toasterTypes';
import { useI18n } from './i18n';

type CompilerErrorProps = {
    error: string[];
};

const CompilerError: React.FunctionComponent<CompilerErrorProps> = ({ error }) => {
    const dispatch = useDispatch();
    const i18n = useI18n();

    const [file, line] = useMemo(() => {
        for (const line of error) {
            const match = line.match(/^ {2}File "(.*)", line (\d+)/);

            if (match) {
                return [match[1], Number(match[2])];
            }
        }

        return [undefined, undefined];
    }, [error]);

    const uuid = useFileStorageUuid(file ?? '');
    const help = useMemo(() => explainError(error), [error]);
    const where = help && describeLocation(help);

    return (
        <>
            <p>{i18n.translate('compilerError.message')}</p>
            {help && (
                <div className="pb-mpy-alerts-compile-error-help">
                    <p>
                        <strong>
                            {where && `${where}：`}
                            {help.title}
                        </strong>
                    </p>
                    <p>💡 {help.hint}</p>
                </div>
            )}
            <details>
                <summary>原始錯誤訊息（英文）</summary>
                <pre className="pb-mpy-alerts-compile-error">{error.join('\n')}</pre>
            </details>
            {file && uuid && (
                <Button
                    icon={<Code />}
                    onClick={() => dispatch(editorGoto(uuid, line))}
                >
                    {i18n.translate('compilerError.gotoErrorButton')}
                </Button>
            )}
        </>
    );
};

export const compilerError: CreateToast<CompilerErrorProps, 'dismiss' | 'gotoError'> = (
    onAction,
    props,
) => ({
    message: <CompilerError {...props} />,
    icon: <Error />,
    intent: Intent.DANGER,
    timeout: 0,
    onDismiss: () => onAction('dismiss'),
});
