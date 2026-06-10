# Notification System Design

## Stage 1 - API Design

### Overview

The Campus Notification System allows students to receive notifications related to:

* Placement
* Result
* Event

The system supports:

* Fetch notifications
* Mark notification as read
* Mark all notifications as read
* Get unread notification count
* Real-time notification delivery

---

### Notification Object

```json
{
  "id": "uuid",
  "type": "Placement",
  "message": "Google Hiring Drive",
  "isRead": false,
  "createdAt": "2026-04-22T17:50:00Z"
}
```

---

### Get Notifications

**Endpoint**

```http
GET /api/notifications
```

**Response**

```json
{
  "notifications": [
    {
      "id": "uuid",
      "type": "Placement",
      "message": "Google Hiring Drive",
      "isRead": false,
      "createdAt": "2026-04-22T17:50:00Z"
    }
  ]
}
```

---

### Mark Notification As Read

**Endpoint**

```http
PATCH /api/notifications/:id/read
```

**Response**

```json
{
  "message": "Notification marked as read"
}
```

---

### Mark All Notifications As Read

**Endpoint**

```http
PATCH /api/notifications/read-all
```

**Response**

```json
{
  "message": "All notifications marked as read"
}
```

---

### Get Unread Notification Count

**Endpoint**

```http
GET /api/notifications/unread-count
```

**Response**

```json
{
  "count": 5
}
```

---

### Real-Time Notifications

Technology Used:

* WebSocket
* Socket.IO

Flow:

```text
Notification Service
        |
        v
    Socket.IO
        |
        v
 Connected Users
```

Benefits:

* Instant notification delivery
* Reduced polling requests
* Better user experience

---

# Stage 2 - Database Design

### Database Choice

PostgreSQL

Reasons:

* Strong relational support
* Reliable transactions
* Efficient indexing
* Scalability

---

### Users Table

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(255) UNIQUE
);
```

---

### Notifications Table

```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id INT REFERENCES users(id),
    type VARCHAR(20),
    message TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### Indexing

```sql
CREATE INDEX idx_notifications_user_read_created
ON notifications(user_id, is_read, created_at DESC);
```

Benefits:

* Faster unread notification lookup
* Faster sorting by latest notifications

---

### Scaling Considerations

As data grows:

* Pagination
* Indexing
* Table Partitioning
* Caching

---

# Stage 3 - Query Optimization

### Existing Query

```sql
SELECT *
FROM notifications
WHERE studentID = 1042
AND isRead = false
ORDER BY createdAt DESC;
```

---

### Problems

1. Uses SELECT *
2. May trigger full table scan
3. Large sorting overhead
4. Unnecessary data retrieval

---

### Optimized Query

```sql
SELECT id, type, message, createdAt
FROM notifications
WHERE studentID = 1042
AND isRead = false
ORDER BY createdAt DESC;
```

---

### Recommended Index

```sql
CREATE INDEX idx_notifications
ON notifications(studentID, isRead, createdAt DESC);
```

---

### Computational Cost

Without Index:

```text
O(N)
```

With Index:

```text
O(log N)
```

---

### Should We Index Every Column?

No.

Reasons:

* Increased storage cost
* Slower inserts
* Slower updates
* Additional maintenance overhead

Indexes should only be created for frequently queried columns.

---

### Students Receiving Placement Notifications In Last 7 Days

```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
AND createdAt >= NOW() - INTERVAL '7 DAYS';
```

---

# Stage 4 - Performance Improvements

### Problem

Notifications are fetched from the database on every page load.

Effects:

* High database load
* Increased latency
* Poor user experience

---

### Solution 1 - Redis Cache

Architecture:

```text
Client
  |
  v
Redis Cache
  |
  v
PostgreSQL
```

Benefits:

* Faster responses
* Reduced database traffic
* Better scalability

Tradeoff:

* Additional infrastructure

---

### Solution 2 - Pagination

```http
GET /api/notifications?page=1&limit=20
```

Benefits:

* Reduced payload size
* Faster API response

---

### Solution 3 - Infinite Scrolling

Load only initial notifications.

Fetch more when user scrolls.

Benefits:

* Better user experience
* Lower server load

---

# Stage 5 - Reliable Notification Delivery

### Existing Implementation

```python
for student_id in student_ids:
    send_email(student_id, message)
    save_to_db(student_id, message)
    push_to_app(student_id, message)
```

---

### Problems

* Sequential processing
* Slow execution
* No retry mechanism
* Partial failures possible

---

### Improved Architecture

Use Queue-Based Processing.

```text
HR
 |
 v
Notification Service
 |
 v
Queue (RabbitMQ / BullMQ)
 |
 +---- Email Worker
 |
 +---- Database Worker
 |
 +---- Push Worker
```

---

### Revised Pseudocode

```javascript
async function notifyAll(studentIds, message) {
  await queue.add("email", {
    studentIds,
    message
  });

  await queue.add("push", {
    studentIds,
    message
  });

  await queue.add("save", {
    studentIds,
    message
  });

  return {
    message: "Notifications queued successfully"
  };
}
```

---

### Failure Handling

If email delivery fails:

* Retry 3 times
* Move to Dead Letter Queue (DLQ)

Benefits:

* Reliability
* No data loss

---

### Should Email And Database Save Be In One Transaction?

No.

Reason:

Database storage and email delivery are independent operations.

Using asynchronous processing ensures:

* Better scalability
* Better fault tolerance
* Eventual consistency

---

# Stage 6 - Priority Inbox

### Requirement

Display Top N most important unread notifications.

Priority depends on:

1. Notification Type
2. Recency

---

### Priority Weights

| Type      | Weight |
| --------- | ------ |
| Placement | 3      |
| Result    | 2      |
| Event     | 1      |

---

### Score Formula

```text
Priority Score = Type Weight + Recency Score
```

---

### Example

```javascript
const weights = {
  Placement: 3,
  Result: 2,
  Event: 1
};
```

---

### Algorithm

1. Fetch unread notifications
2. Calculate priority score
3. Sort by score descending
4. Return top N notifications

---

### JavaScript Implementation

```javascript
function getTopNotifications(notifications, limit = 10) {
  const weights = {
    Placement: 3,
    Result: 2,
    Event: 1
  };

  return notifications
    .filter(notification => !notification.isRead)
    .map(notification => ({
      ...notification,
      score:
        weights[notification.type] +
        new Date(notification.createdAt).getTime() / 1000000000000
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
```

---

### Efficient Maintenance

As new notifications arrive continuously:

Use a Max Heap / Priority Queue.

Benefits:

* Insert: O(log N)
* Remove Top: O(log N)
* Efficient real-time ranking

---

## Conclusion

The proposed notification system provides:

* RESTful APIs
* Real-time delivery using Socket.IO
* PostgreSQL-based storage
* Query optimization through indexing
* Redis caching for scalability
* Queue-based processing for reliability
* Priority Inbox using weighted ranking and priority queues

The design is scalable, reliable, and suitable for handling large numbers of students and notifications.
