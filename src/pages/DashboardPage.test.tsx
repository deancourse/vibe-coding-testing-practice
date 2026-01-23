import { render, screen, waitFor } from '@testing-library/react';
import { DashboardPage } from './DashboardPage';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { productApi } from '../api/productApi';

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

// Mock productApi
vi.mock('../api/productApi', () => ({
    productApi: {
        getProducts: vi.fn(),
    }
}));

const mockProducts = [
    { id: 1, name: 'Product A', description: 'Desc A', price: 100 },
    { id: 2, name: 'Product B', description: 'Desc B', price: 200 },
];

describe('DashboardPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default mock user
        mockUseAuth.mockReturnValue({
            user: { role: 'user', username: 'TestUser' },
            logout: mockLogout,
        });
        // Default mock api
        (productApi.getProducts as any).mockResolvedValue(mockProducts);
    });

    describe('UI 渲染', () => {
        it('檢查儀表板基本元素', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByRole('heading', { name: /儀表板/i })).toBeInTheDocument();
            expect(screen.getByText(/Welcome, TestUser/i)).toBeInTheDocument();
            expect(screen.getByRole('heading', { name: /商品列表/i })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /登出/i })).toBeInTheDocument();

            // Wait for loading to finish to avoid act warnings
            await waitFor(() => {
                expect(screen.queryByText(/载入商品中.../i)).not.toBeInTheDocument();
            });
        });

        it('管理員專屬連結顯示', async () => {
            // Case 1: Admin
            mockUseAuth.mockReturnValue({
                user: { role: 'admin', username: 'AdminUser' },
                logout: mockLogout,
            });

            const { unmount } = render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByRole('link', { name: /管理後台/i })).toBeInTheDocument();

            // Cleanup
            await waitFor(() => {
                expect(screen.queryByText(/载入商品中.../i)).not.toBeInTheDocument();
            });
            unmount();

            // Case 2: User
            mockUseAuth.mockReturnValue({
                user: { role: 'user', username: 'NormalUser' },
                logout: mockLogout,
            });

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );
            expect(screen.queryByRole('link', { name: /管理後台/i })).not.toBeInTheDocument();

            await waitFor(() => {
                expect(screen.queryByText(/载入商品中.../i)).not.toBeInTheDocument();
            });
        });
    });

    describe('API 互動', () => {
        it('成功載入商品列表', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByText(/載入商品中.../i)).toBeInTheDocument();

            await waitFor(() => {
                expect(screen.getByText('Product A')).toBeInTheDocument();
                expect(screen.getByText('Product B')).toBeInTheDocument();
                expect(screen.getByText('NT$ 100')).toBeInTheDocument();
            });
        });

        it('載入商品失敗', async () => {
            const errorMessage = '無法連線到伺服器';
            (productApi.getProducts as any).mockRejectedValue({
                response: {
                    data: { message: errorMessage }
                }
            });

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            await waitFor(() => {
                expect(screen.getByText(errorMessage)).toBeInTheDocument();
            });

            expect(screen.queryByText('Product A')).not.toBeInTheDocument();
        });
    });

    describe('互動邏輯', () => {
        it('點擊登出按鈕', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            await userEvent.click(screen.getByRole('button', { name: /登出/i }));

            expect(mockLogout).toHaveBeenCalled();
            expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true, state: null });
        });
    });
});
