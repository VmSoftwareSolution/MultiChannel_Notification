namespace Test.Application._Fixtures
{
    using FluentValidation;
    using MediatR;

    public record CreateAlertTestCommand(string Name) : IRequest<string>;

    public class CreateAlertTestCommandHandler : IRequestHandler<CreateAlertTestCommand, string>
    {
        public Task<string> Handle(CreateAlertTestCommand request, CancellationToken cancellationToken)
        {
            return Task.FromResult(request.Name);
        }
    }

    public class CreateAlertTestCommandValidator : AbstractValidator<CreateAlertTestCommand>
    {
        public CreateAlertTestCommandValidator()
        {
            RuleFor(command => command.Name).NotEmpty();
        }
    }
}
