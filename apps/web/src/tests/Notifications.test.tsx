import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Notifications } from '../pages/Notifications.tsx';

const fetchMock = global.fetch as ReturnType<typeof vi.fn>;

function jsonResponse(data: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify({ success: true, data }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe('Notifications page', () => {
  it('renders notifications from the API', async () => {
    fetchMock.mockReturnValueOnce(
      jsonResponse([
        {
          id: 'n1',
          type: 'FRIEND_REQUEST',
          title: 'New Friend Request',
          body: 'Alice sent you a friend request',
          link: '/friends',
          relatedId: null,
          readAt: null,
          createdAt: new Date().toISOString(),
        },
      ]),
    );

    render(
      <MemoryRouter>
        <Notifications />
      </MemoryRouter>,
    );

    expect(await screen.findByText('New Friend Request')).toBeInTheDocument();
    expect(screen.getByText('Alice sent you a friend request')).toBeInTheDocument();
  });

  it('shows empty state when there are no notifications', async () => {
    fetchMock.mockReturnValueOnce(jsonResponse([]));
    render(
      <MemoryRouter>
        <Notifications />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/No notifications yet/i)).toBeInTheDocument();
  });

  it('deletes a notification', async () => {
    fetchMock
      .mockReturnValueOnce(
        jsonResponse([
          {
            id: 'n1',
            type: 'DM',
            title: 'Message',
            body: 'hi',
            link: null,
            relatedId: null,
            readAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        ]),
      )
      .mockReturnValueOnce(jsonResponse({}));

    render(
      <MemoryRouter>
        <Notifications />
      </MemoryRouter>,
    );

    await screen.findByText('Message');
    await userEvent.click(screen.getByTitle('Delete'));
    await waitFor(() => expect(screen.queryByText('Message')).not.toBeInTheDocument());
  });
});
