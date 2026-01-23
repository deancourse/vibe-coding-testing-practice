import { render, screen, waitFor } from '@testing-library/react';
import { LoginPage } from './LoginPage';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

// Mock useAuth
const mockLogin = vi.fn();
const mockClearAuthExpiredMessage = vi.fn();
const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', () => ({
    useAuth: () => mockUseAuth()
}));

describe('LoginPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default mock implementation
        mockUseAuth.mockReturnValue({
            login: mockLogin,
            isAuthenticated: false,
            authExpiredMessage: '',
            clearAuthExpiredMessage: mockClearAuthExpiredMessage,
        });
    });

    describe('UI 渲染', () => {
        it('檢查登入頁面基本元素', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            expect(screen.getByRole('heading', { name: /歡迎回來/i })).toBeInTheDocument();
            expect(screen.getByLabelText(/電子郵件/i)).toBeInTheDocument();
            expect(screen.getByLabelText(/密碼/i)).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /登入/i })).toBeInTheDocument();
        });
    });

    describe('表單驗證', () => {
        it('驗證無效的 Email 格式', async () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText(/電子郵件/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await userEvent.type(emailInput, 'invalid-email');
            await userEvent.click(submitButton);

            expect(screen.getByText(/請輸入有效的 Email 格式/i)).toBeInTheDocument();
            expect(mockLogin).not.toHaveBeenCalled();
        });

        it('驗證密碼長度不足', async () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            // Case 1: Length < 8
            await userEvent.type(passwordInput, '1234567');
            await userEvent.click(submitButton);

            expect(screen.getByText(/密碼必須至少 8 個字元/i)).toBeInTheDocument();
            expect(mockLogin).not.toHaveBeenCalled();
        });

        it('驗證密碼缺少英文字母或數字', async () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            // Case 2: No letters
            await userEvent.type(passwordInput, '12345678');
            await userEvent.click(submitButton);
            expect(screen.getByText(/密碼必須包含英文字母和數字/i)).toBeInTheDocument();

            await userEvent.clear(passwordInput);
            await userEvent.type(passwordInput, 'abcdefgh');
            await userEvent.click(submitButton);
            expect(screen.getByText(/密碼必須包含英文字母和數字/i)).toBeInTheDocument();

            expect(mockLogin).not.toHaveBeenCalled();
        });
    });

    describe('API 互動', () => {
        it('驗證登入成功流程', async () => {
            let resolveLogin: (value: void | PromiseLike<void>) => void;
            const loginPromise = new Promise<void>((resolve) => {
                resolveLogin = resolve;
            });
            mockLogin.mockReturnValue(loginPromise);

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText(/電子郵件/i);
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await userEvent.type(emailInput, 'test@example.com');
            await userEvent.type(passwordInput, 'Valid123');
            await userEvent.click(submitButton);

            expect(screen.getByText(/登入中.../i)).toBeInTheDocument();
            expect(submitButton).toBeDisabled();

            resolveLogin!();

            await waitFor(() => {
                expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'Valid123');
            });

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
            });
        });

        it('驗證登入失敗流程', async () => {
            const errorMessage = '帳號或密碼錯誤';
            const mockError = {
                response: {
                    data: {
                        message: errorMessage
                    }
                }
            };
            mockLogin.mockRejectedValueOnce(mockError);

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText(/電子郵件/i);
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await userEvent.type(emailInput, 'test@example.com');
            await userEvent.type(passwordInput, 'Valid123');
            await userEvent.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(errorMessage)).toBeInTheDocument();
            });

            expect(screen.queryByText(/登入中.../i)).not.toBeInTheDocument();
            expect(submitButton).not.toBeDisabled();
        });

        it('顯示 Auth Context 的過期訊息', async () => {
            const expiredMsg = "連線逾時";
            mockUseAuth.mockReturnValue({
                login: mockLogin,
                isAuthenticated: false,
                authExpiredMessage: expiredMsg,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            // Wait for useEffect
            await waitFor(() => {
                expect(screen.getByText(expiredMsg)).toBeInTheDocument();
            });
            expect(mockClearAuthExpiredMessage).toHaveBeenCalled();
        });
    });

    describe('權限/路由', () => {
        it('已登入狀態自動導向', () => {
            mockUseAuth.mockReturnValue({
                login: mockLogin,
                isAuthenticated: true,
                authExpiredMessage: '',
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
        });
    });
});
