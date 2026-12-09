
import { tokens } from "../store";

export async function getQueueStats(queueId: string) {
    // Get recent completed tokens
    const completedTokens = tokens
        .filter(
            (token) =>
                token.queue_id === queueId &&
                token.status === "COMPLETED" &&
                token.called_at &&
                token.completed_at
        )
        .map((token) => {
            const start = new Date(token.called_at).getTime();
            const end = new Date(token.completed_at).getTime();

            return {
                completed_at: end,
                duration: (end - start) / 60000
            };
        })
        .filter(
            (token) =>
                Number.isFinite(token.duration) &&
                token.duration > 0 &&
                token.duration <= 120
        )
        .sort((a, b) => b.completed_at - a.completed_at)
        .slice(0, 10);

    // Calculate average service time
    const avgServiceTime = completedTokens.length > 0
        ? completedTokens.reduce(
        (total, token) => total + token.duration,
        0
    ) / completedTokens.length
        : 5;

    // Count waiting tokens
    const waiting = tokens.filter(
        (token) =>
            token.queue_id === queueId &&
            token.status === "WAITING"
    ).length;

    // Find currently serving token
    const currentToken = tokens.find(
        (token) =>
            token.queue_id === queueId &&
            token.status === "CALLED"
    );

    // Calculate remaining service time
    let remainingTime = 0;

    if (currentToken?.called_at) {
        const elapsed =
            (Date.now() - new Date(currentToken.called_at).getTime()) /
            60000;

        remainingTime = Math.max(
            0,
            avgServiceTime - elapsed
        );
    }

    // Calculate estimated waiting time
    const estimatedWait = Math.ceil(
        remainingTime + waiting * avgServiceTime
    );

    return {
        waiting_count: waiting,
        estimated_wait_minutes: estimatedWait,
        average_service_minutes: Number(
            avgServiceTime.toFixed(1)
        ),
        current_remaining_minutes: Number(
            remainingTime.toFixed(1)
        ),
        samples_used: completedTokens.length
    };
}
