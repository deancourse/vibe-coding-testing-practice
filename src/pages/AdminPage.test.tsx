import { render, screen } from '@testing-library/react';
import { AdminPage } from './AdminPage';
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
const mockLogout = vi.fn();
const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
    useAuth: () => mockUseAuth()
}));

describe('AdminPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default mock
        mockUseAuth.mockReturnValue({
            user: { role: 'admin', username: 'AdminUser' },
            logout: mockLogout,
        });
    });

    describe('UI 渲染', () => {
        it('檢查管理頁面基本元素', () => {
            render(
                <MemoryRouter>
                    <AdminPage />
                </MemoryRouter>
            );

            expect(screen.getByRole('heading', { name: /管理後台/i })).toBeInTheDocument();
            expect(screen.getByRole('link', { name: /返回/i })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /登出/i })).toBeInTheDocument();
            expect(screen.getByText('管理員')).toBeInTheDocument();
        });

        it('一般用戶與管理員的角色標籤顯示', () => {
            // Case 1: Admin (Already set in beforeEach)
            const { unmount } = render(
                <MemoryRouter>
                    <AdminPage />
                </MemoryRouter>
            );
            expect(screen.getByText('管理員')).toBeInTheDocument();
            unmount();

            // Case 2: User
            mockUseAuth.mockReturnValue({
                user: { role: 'user', username: 'NormalUser' },
                logout: mockLogout,
            });

            render(
                <MemoryRouter>
                    <AdminPage />
                </MemoryRouter>
            );
            expect(screen.getByText('一般用戶')).toBeInTheDocument();
        });
    });

    describe('互動邏輯', () => {
        it('點擊返回連結', async () => {
            render(
                <MemoryRouter>
                    <AdminPage />
                </MemoryRouter>
            );

            const backLink = screen.getByRole('link', { name: /返回/i });
            expect(backLink).toHaveAttribute('href', '/dashboard');
            // Note: We don't need to click it if we check the href attributes for Link, 
            // but clicking it inside MemoryRouter updates the history. 
            // Since we mocked useNavigate, but Link uses internal context, verifying href is usually enough for unit test.
            // If we want to check navigation strictly we might mock Link or check location.
            // Actually, let's just check the attribute.
        });

        it('點擊登出按鈕', async () => {
            render(
                <MemoryRouter>
                    <AdminPage />
                </MemoryRouter>
            );

            await userEvent.click(screen.getByRole('button', { name: /登出/i }));

            expect(mockLogout).toHaveBeenCalled();
            expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true, state: null });
        });
    });
});
